-- Level Up Athletics — database schema and row-level security policies.
-- Run this once against a fresh Supabase project (SQL Editor -> New query -> paste -> Run).

-- ============================================================
-- Extensions
-- ============================================================
create extension if not exists "pgcrypto";

-- ============================================================
-- Tables
-- ============================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  created_at timestamptz not null default now(),
  -- Identity (Profile tab)
  sport text,
  position text,
  favorite_player text,
  favorite_team text,
  shoe_rotation text[] not null default '{}',
  -- Preferences (Settings tab)
  profile_visibility text not null default 'private' check (profile_visibility in ('public', 'private')),
  units_weight text not null default 'lb' check (units_weight in ('kg', 'lb')),
  units_distance text not null default 'mi' check (units_distance in ('km', 'mi')),
  time_format text not null default '12h' check (time_format in ('12h', '24h')),
  notif_session_reminders boolean not null default false,
  notif_badge_alerts boolean not null default false,
  notif_missed_session boolean not null default false,
  whoop_sync_enabled boolean not null default false,
  whoop_burn_override boolean not null default false,
  dietary_restriction text,
  nutrition_calories integer,
  nutrition_protein_g integer,
  nutrition_carbs_g integer,
  nutrition_fat_g integer,
  nutrition_notes text,
  -- Onboarding questionnaire
  age integer,
  height_cm numeric,
  weight_kg numeric,
  biological_sex text check (biological_sex in ('male', 'female')),
  primary_goal text check (primary_goal in ('cut', 'maintain', 'bulk')),
  workouts_per_week integer,
  onboarding_completed boolean not null default false,
  experience_level text check (experience_level in ('beginner', 'intermediate', 'advanced')),
  equipment_access text[] not null default '{}'
);

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sport text,
  invite_code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'athlete' check (role in ('coach', 'captain', 'athlete')),
  created_at timestamptz not null default now(),
  unique (team_id, user_id)
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  title text not null,
  type text not null default 'practice' check (type in ('practice', 'game', 'meeting', 'other')),
  location text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  notes text,
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.event_rsvps (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null check (status in ('yes', 'no', 'maybe')),
  created_at timestamptz not null default now(),
  unique (event_id, user_id)
);

create table if not exists public.workouts (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  title text not null,
  description text,
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  is_completed boolean not null default false,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  entry_date date not null default current_date,
  readiness text check (readiness in ('low', 'medium', 'high')),
  content text,
  good_habits text,
  bad_habits text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, entry_date)
);

create table if not exists public.workout_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  workout_id uuid references public.workouts (id) on delete set null,
  team_id uuid not null references public.teams (id) on delete cascade,
  title text not null,
  notes text,
  duration_minutes integer,
  performed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- ============================================================
-- Helper functions (security definer to avoid RLS recursion)
-- ============================================================

create or replace function public.is_team_member(p_team_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.team_members
    where team_id = p_team_id and user_id = auth.uid()
  );
$$;

create or replace function public.is_team_leader(p_team_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.team_members
    where team_id = p_team_id and user_id = auth.uid() and role in ('coach', 'captain')
  );
$$;

-- Called by a signed-in user to join a team via its invite code.
create or replace function public.join_team_by_code(p_invite_code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_team_id uuid;
begin
  select id into v_team_id from public.teams where invite_code = upper(p_invite_code);

  if v_team_id is null then
    raise exception 'Invalid invite code';
  end if;

  insert into public.team_members (team_id, user_id, role)
  values (v_team_id, auth.uid(), 'athlete')
  on conflict (team_id, user_id) do nothing;

  return v_team_id;
end;
$$;

-- Automatically add the creator of a team as its first coach.
create or replace function public.handle_new_team()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.team_members (team_id, user_id, role)
  values (new.id, new.created_by, 'coach');
  return new;
end;
$$;

drop trigger if exists on_team_created on public.teams;
create trigger on_team_created
  after insert on public.teams
  for each row execute function public.handle_new_team();

-- Automatically create a profile row when a new auth user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================
-- Row Level Security
-- ============================================================

alter table public.profiles enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.events enable row level security;
alter table public.event_rsvps enable row level security;
alter table public.workouts enable row level security;
alter table public.workout_logs enable row level security;
alter table public.goals enable row level security;
alter table public.journal_entries enable row level security;

-- profiles: visible to any signed-in user (names only), editable by owner
create policy "profiles are viewable by authenticated users"
  on public.profiles for select
  to authenticated
  using (true);

create policy "users can update their own profile"
  on public.profiles for update
  to authenticated
  using (id = auth.uid());

create policy "users can insert their own profile"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid());

-- teams: visible to members, creatable by any signed-in user
create policy "team members can view their teams"
  on public.teams for select
  to authenticated
  using (public.is_team_member(id));

create policy "authenticated users can create teams"
  on public.teams for insert
  to authenticated
  with check (created_by = auth.uid());

create policy "team leaders can update their team"
  on public.teams for update
  to authenticated
  using (public.is_team_leader(id));

-- team_members: visible to fellow members; membership changes go through
-- join_team_by_code() / handle_new_team(), both security definer.
create policy "team members can view team roster"
  on public.team_members for select
  to authenticated
  using (public.is_team_member(team_id));

create policy "team leaders can update member roles"
  on public.team_members for update
  to authenticated
  using (public.is_team_leader(team_id));

create policy "team leaders can remove members"
  on public.team_members for delete
  to authenticated
  using (public.is_team_leader(team_id));

-- events: visible to team members, manageable by members / leaders
create policy "team members can view events"
  on public.events for select
  to authenticated
  using (public.is_team_member(team_id));

create policy "team members can create events"
  on public.events for insert
  to authenticated
  with check (public.is_team_member(team_id) and created_by = auth.uid());

create policy "creators and leaders can update events"
  on public.events for update
  to authenticated
  using (created_by = auth.uid() or public.is_team_leader(team_id));

create policy "creators and leaders can delete events"
  on public.events for delete
  to authenticated
  using (created_by = auth.uid() or public.is_team_leader(team_id));

-- event_rsvps: visible to team members, editable by the RSVP's owner
create policy "team members can view rsvps"
  on public.event_rsvps for select
  to authenticated
  using (
    exists (
      select 1 from public.events
      where events.id = event_rsvps.event_id
      and public.is_team_member(events.team_id)
    )
  );

create policy "users can upsert their own rsvp"
  on public.event_rsvps for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "users can update their own rsvp"
  on public.event_rsvps for update
  to authenticated
  using (user_id = auth.uid());

create policy "users can delete their own rsvp"
  on public.event_rsvps for delete
  to authenticated
  using (user_id = auth.uid());

-- workouts: visible to team members, manageable by members / leaders
create policy "team members can view workouts"
  on public.workouts for select
  to authenticated
  using (public.is_team_member(team_id));

create policy "team members can create workouts"
  on public.workouts for insert
  to authenticated
  with check (public.is_team_member(team_id) and created_by = auth.uid());

create policy "creators and leaders can update workouts"
  on public.workouts for update
  to authenticated
  using (created_by = auth.uid() or public.is_team_leader(team_id));

create policy "creators and leaders can delete workouts"
  on public.workouts for delete
  to authenticated
  using (created_by = auth.uid() or public.is_team_leader(team_id));

-- workout_logs: owners see their own logs, leaders see the whole team's logs
create policy "owners and leaders can view workout logs"
  on public.workout_logs for select
  to authenticated
  using (user_id = auth.uid() or public.is_team_leader(team_id));

create policy "users can log their own workouts"
  on public.workout_logs for insert
  to authenticated
  with check (user_id = auth.uid() and public.is_team_member(team_id));

create policy "users can update their own workout logs"
  on public.workout_logs for update
  to authenticated
  using (user_id = auth.uid());

create policy "users can delete their own workout logs"
  on public.workout_logs for delete
  to authenticated
  using (user_id = auth.uid());

-- goals: fully private to the owner
create policy "users can view their own goals"
  on public.goals for select
  to authenticated
  using (user_id = auth.uid());

create policy "users can create their own goals"
  on public.goals for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "users can update their own goals"
  on public.goals for update
  to authenticated
  using (user_id = auth.uid());

create policy "users can delete their own goals"
  on public.goals for delete
  to authenticated
  using (user_id = auth.uid());

-- journal_entries: fully private to the owner
create policy "users can view their own journal entries"
  on public.journal_entries for select
  to authenticated
  using (user_id = auth.uid());

create policy "users can create their own journal entries"
  on public.journal_entries for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "users can update their own journal entries"
  on public.journal_entries for update
  to authenticated
  using (user_id = auth.uid());

create policy "users can delete their own journal entries"
  on public.journal_entries for delete
  to authenticated
  using (user_id = auth.uid());

-- ============================================================
-- Weight Room (exercise library, templates, live logging)
-- ============================================================

create table if not exists public.exercises (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  muscle_group text not null check (muscle_group in (
    'Chest', 'Back', 'Shoulders', 'Quads', 'Hamstrings/Glutes', 'Calves',
    'Biceps', 'Triceps', 'Core', 'Olympic/Power', 'Full Body/Functional', 'Explosive/Plyometric'
  )),
  primary_muscles text not null,
  secondary_muscles text,
  equipment text not null
);

create table if not exists public.workout_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.template_exercises (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.workout_templates (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete restrict,
  position integer not null default 0,
  superset_group integer,
  created_at timestamptz not null default now()
);

create table if not exists public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  template_id uuid references public.workout_templates (id) on delete set null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.session_exercises (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.workout_sessions (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete restrict,
  position integer not null default 0,
  superset_group integer,
  created_at timestamptz not null default now()
);

create table if not exists public.session_sets (
  id uuid primary key default gen_random_uuid(),
  session_exercise_id uuid not null references public.session_exercises (id) on delete cascade,
  set_number integer not null,
  weight numeric,
  reps integer,
  set_type text not null default 'normal' check (set_type in ('normal', 'warmup', 'failure', 'dropset')),
  is_confirmed boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.owns_template(p_template_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.workout_templates
    where id = p_template_id and user_id = auth.uid()
  );
$$;

create or replace function public.owns_session(p_session_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.workout_sessions
    where id = p_session_id and user_id = auth.uid()
  );
$$;

create or replace function public.owns_session_exercise(p_session_exercise_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.session_exercises se
    join public.workout_sessions ws on ws.id = se.session_id
    where se.id = p_session_exercise_id and ws.user_id = auth.uid()
  );
$$;

alter table public.exercises enable row level security;
alter table public.workout_templates enable row level security;
alter table public.template_exercises enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.session_exercises enable row level security;
alter table public.session_sets enable row level security;

create policy "exercises are viewable by authenticated users"
  on public.exercises for select
  to authenticated
  using (true);

create policy "users can view their own templates"
  on public.workout_templates for select
  to authenticated
  using (user_id = auth.uid());

create policy "users can create their own templates"
  on public.workout_templates for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "users can update their own templates"
  on public.workout_templates for update
  to authenticated
  using (user_id = auth.uid());

create policy "users can delete their own templates"
  on public.workout_templates for delete
  to authenticated
  using (user_id = auth.uid());

create policy "users can view their own template exercises"
  on public.template_exercises for select
  to authenticated
  using (public.owns_template(template_id));

create policy "users can add their own template exercises"
  on public.template_exercises for insert
  to authenticated
  with check (public.owns_template(template_id));

create policy "users can update their own template exercises"
  on public.template_exercises for update
  to authenticated
  using (public.owns_template(template_id));

create policy "users can delete their own template exercises"
  on public.template_exercises for delete
  to authenticated
  using (public.owns_template(template_id));

create policy "users can view their own sessions"
  on public.workout_sessions for select
  to authenticated
  using (user_id = auth.uid());

create policy "users can create their own sessions"
  on public.workout_sessions for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "users can update their own sessions"
  on public.workout_sessions for update
  to authenticated
  using (user_id = auth.uid());

create policy "users can delete their own sessions"
  on public.workout_sessions for delete
  to authenticated
  using (user_id = auth.uid());

create policy "users can view their own session exercises"
  on public.session_exercises for select
  to authenticated
  using (public.owns_session(session_id));

create policy "users can add their own session exercises"
  on public.session_exercises for insert
  to authenticated
  with check (public.owns_session(session_id));

create policy "users can update their own session exercises"
  on public.session_exercises for update
  to authenticated
  using (public.owns_session(session_id));

create policy "users can delete their own session exercises"
  on public.session_exercises for delete
  to authenticated
  using (public.owns_session(session_id));

create policy "users can view their own session sets"
  on public.session_sets for select
  to authenticated
  using (public.owns_session_exercise(session_exercise_id));

create policy "users can add their own session sets"
  on public.session_sets for insert
  to authenticated
  with check (public.owns_session_exercise(session_exercise_id));

create policy "users can update their own session sets"
  on public.session_sets for update
  to authenticated
  using (public.owns_session_exercise(session_exercise_id));

create policy "users can delete their own session sets"
  on public.session_sets for delete
  to authenticated
  using (public.owns_session_exercise(session_exercise_id));

-- Auto-generated exercise seed data (240 exercises across 12 muscle groups).
insert into public.exercises (name, muscle_group, primary_muscles, secondary_muscles, equipment) values
  ('Barbell Bench Press', 'Chest', 'Chest', 'Triceps, Shoulders', 'Barbell'),
  ('Incline Barbell Bench Press', 'Chest', 'Chest', 'Triceps, Shoulders', 'Barbell'),
  ('Decline Barbell Bench Press', 'Chest', 'Chest', 'Triceps', 'Barbell'),
  ('Dumbbell Bench Press', 'Chest', 'Chest', 'Triceps, Shoulders', 'Dumbbell'),
  ('Incline Dumbbell Press', 'Chest', 'Chest', 'Triceps, Shoulders', 'Dumbbell'),
  ('Decline Dumbbell Press', 'Chest', 'Chest', 'Triceps', 'Dumbbell'),
  ('Machine Chest Press', 'Chest', 'Chest', 'Triceps, Shoulders', 'Machine'),
  ('Smith Machine Bench Press', 'Chest', 'Chest', 'Triceps, Shoulders', 'Machine'),
  ('Push-ups', 'Chest', 'Chest', 'Triceps, Shoulders, Core', 'Bodyweight'),
  ('Weighted Push-ups', 'Chest', 'Chest', 'Triceps, Shoulders, Core', 'Bodyweight'),
  ('Incline Push-ups', 'Chest', 'Chest (lower)', 'Triceps', 'Bodyweight'),
  ('Decline Push-ups', 'Chest', 'Chest (upper)', 'Triceps, Shoulders', 'Bodyweight'),
  ('Dumbbell Flyes', 'Chest', 'Chest', 'Shoulders', 'Dumbbell'),
  ('Incline Dumbbell Flyes', 'Chest', 'Chest (upper)', 'Shoulders', 'Dumbbell'),
  ('Cable Flyes (mid)', 'Chest', 'Chest', 'Shoulders', 'Cable'),
  ('Cable Flyes (low-to-high)', 'Chest', 'Chest (upper)', 'Shoulders', 'Cable'),
  ('Cable Flyes (high-to-low)', 'Chest', 'Chest (lower)', 'Shoulders', 'Cable'),
  ('Pec Deck Machine', 'Chest', 'Chest', null, 'Machine'),
  ('Chest Dips', 'Chest', 'Chest', 'Triceps, Shoulders', 'Bodyweight'),
  ('Svend Press', 'Chest', 'Chest', 'Shoulders', 'Plate'),
  ('Pull-ups', 'Back', 'Back', 'Biceps, Shoulders', 'Bodyweight'),
  ('Chin-ups', 'Back', 'Back', 'Biceps', 'Bodyweight'),
  ('Wide-Grip Pull-up', 'Back', 'Back', 'Biceps', 'Bodyweight'),
  ('Neutral-Grip Pull-up', 'Back', 'Back', 'Biceps', 'Bodyweight'),
  ('Lat Pulldown (wide)', 'Back', 'Back', 'Biceps', 'Cable'),
  ('Lat Pulldown (close grip)', 'Back', 'Back', 'Biceps', 'Cable'),
  ('Straight-Arm Pulldown', 'Back', 'Back', 'Triceps', 'Cable'),
  ('Barbell Row', 'Back', 'Back', 'Biceps, Shoulders', 'Barbell'),
  ('Pendlay Row', 'Back', 'Back', 'Biceps', 'Barbell'),
  ('Single-Arm Dumbbell Row', 'Back', 'Back', 'Biceps, Shoulders', 'Dumbbell'),
  ('T-Bar Row', 'Back', 'Back', 'Biceps, Shoulders', 'Machine/Barbell'),
  ('Seated Cable Row', 'Back', 'Back', 'Biceps, Shoulders', 'Cable'),
  ('Chest-Supported Row', 'Back', 'Back', 'Biceps, Shoulders', 'Machine'),
  ('Meadows Row', 'Back', 'Back', 'Biceps', 'Barbell'),
  ('Conventional Deadlift', 'Back', 'Back', 'Glutes, Hamstrings', 'Barbell'),
  ('Sumo Deadlift', 'Back', 'Back', 'Glutes, Hamstrings, Quads', 'Barbell'),
  ('Rack Pull', 'Back', 'Back', 'Glutes, Hamstrings', 'Barbell'),
  ('Good Morning', 'Back', 'Back', 'Hamstrings, Glutes', 'Barbell'),
  ('Barbell Shrug', 'Back', 'Traps', null, 'Barbell'),
  ('Face Pull', 'Back', 'Back (rear delt/rhomboid)', 'Shoulders', 'Cable'),
  ('Barbell Overhead Press', 'Shoulders', 'Shoulders', 'Triceps, Core', 'Barbell'),
  ('Seated Barbell Press', 'Shoulders', 'Shoulders', 'Triceps', 'Barbell'),
  ('Dumbbell Shoulder Press', 'Shoulders', 'Shoulders', 'Triceps', 'Dumbbell'),
  ('Arnold Press', 'Shoulders', 'Shoulders', 'Triceps', 'Dumbbell'),
  ('Machine Shoulder Press', 'Shoulders', 'Shoulders', 'Triceps', 'Machine'),
  ('Push Press', 'Shoulders', 'Shoulders', 'Triceps, Legs', 'Barbell'),
  ('Behind-the-Neck Press', 'Shoulders', 'Shoulders', 'Triceps', 'Barbell'),
  ('Lateral Raise', 'Shoulders', 'Shoulders', 'Traps', 'Dumbbell'),
  ('Cable Lateral Raise', 'Shoulders', 'Shoulders', 'Traps', 'Cable'),
  ('Leaning Lateral Raise', 'Shoulders', 'Shoulders', 'Traps', 'Dumbbell'),
  ('Front Raise', 'Shoulders', 'Shoulders', 'Chest', 'Dumbbell'),
  ('Plate Front Raise', 'Shoulders', 'Shoulders', 'Chest', 'Plate'),
  ('Dumbbell Rear Delt Flye', 'Shoulders', 'Shoulders (rear)', 'Back', 'Dumbbell'),
  ('Machine Rear Delt Flye', 'Shoulders', 'Shoulders (rear)', 'Back', 'Machine'),
  ('Cable Rear Delt Flye', 'Shoulders', 'Shoulders (rear)', 'Back', 'Cable'),
  ('Barbell Upright Row', 'Shoulders', 'Shoulders', 'Traps, Biceps', 'Barbell'),
  ('Cable Upright Row', 'Shoulders', 'Shoulders', 'Traps, Biceps', 'Cable'),
  ('Cuban Press', 'Shoulders', 'Shoulders', 'Rotator Cuff', 'Dumbbell'),
  ('Bradford Press', 'Shoulders', 'Shoulders', 'Triceps', 'Barbell'),
  ('Single-Arm Landmine Press', 'Shoulders', 'Shoulders', 'Triceps, Core', 'Barbell'),
  ('Back Squat', 'Quads', 'Quads', 'Glutes', 'Barbell'),
  ('Front Squat', 'Quads', 'Quads', 'Glutes, Core', 'Barbell'),
  ('Box Squat', 'Quads', 'Quads', 'Glutes', 'Barbell'),
  ('Goblet Squat', 'Quads', 'Quads', 'Glutes, Core', 'Dumbbell'),
  ('Hack Squat', 'Quads', 'Quads', 'Glutes', 'Machine'),
  ('Leg Press', 'Quads', 'Quads', 'Glutes, Hamstrings', 'Machine'),
  ('Bulgarian Split Squat', 'Quads', 'Quads', 'Glutes', 'Dumbbell'),
  ('Walking Lunge', 'Quads', 'Quads', 'Glutes, Hamstrings', 'Dumbbell'),
  ('Reverse Lunge', 'Quads', 'Quads', 'Glutes', 'Dumbbell'),
  ('Step-Up', 'Quads', 'Quads', 'Glutes', 'Dumbbell'),
  ('Leg Extension', 'Quads', 'Quads', null, 'Machine'),
  ('Zercher Squat', 'Quads', 'Quads', 'Glutes, Core', 'Barbell'),
  ('Smith Machine Squat', 'Quads', 'Quads', 'Glutes', 'Machine'),
  ('Sissy Squat', 'Quads', 'Quads', null, 'Bodyweight'),
  ('Pistol Squat', 'Quads', 'Quads', 'Glutes, Core', 'Bodyweight'),
  ('Belt Squat', 'Quads', 'Quads', 'Glutes', 'Machine'),
  ('Overhead Squat', 'Quads', 'Quads', 'Core, Shoulders', 'Barbell'),
  ('Wall Sit', 'Quads', 'Quads', null, 'Bodyweight'),
  ('Curtsy Lunge', 'Quads', 'Quads', 'Glutes', 'Dumbbell'),
  ('Cyclist Squat (heels elevated)', 'Quads', 'Quads', null, 'Barbell'),
  ('Romanian Deadlift', 'Hamstrings/Glutes', 'Hamstrings', 'Glutes, Back', 'Barbell'),
  ('Stiff-Leg Deadlift', 'Hamstrings/Glutes', 'Hamstrings', 'Glutes, Back', 'Barbell'),
  ('Sumo Romanian Deadlift', 'Hamstrings/Glutes', 'Hamstrings', 'Glutes, Adductors', 'Barbell'),
  ('Cable Pull-Through', 'Hamstrings/Glutes', 'Glutes', 'Hamstrings', 'Cable'),
  ('Hip Thrust', 'Hamstrings/Glutes', 'Glutes', 'Hamstrings', 'Barbell'),
  ('Barbell Glute Bridge', 'Hamstrings/Glutes', 'Glutes', 'Hamstrings', 'Barbell'),
  ('Single-Leg Hip Thrust', 'Hamstrings/Glutes', 'Glutes', 'Hamstrings', 'Bodyweight'),
  ('Seated Leg Curl', 'Hamstrings/Glutes', 'Hamstrings', null, 'Machine'),
  ('Lying Leg Curl', 'Hamstrings/Glutes', 'Hamstrings', 'Calves', 'Machine'),
  ('Standing Leg Curl', 'Hamstrings/Glutes', 'Hamstrings', null, 'Machine'),
  ('Nordic Curl', 'Hamstrings/Glutes', 'Hamstrings', null, 'Bodyweight'),
  ('Cable Glute Kickback', 'Hamstrings/Glutes', 'Glutes', 'Hamstrings', 'Cable'),
  ('Machine Glute Kickback', 'Hamstrings/Glutes', 'Glutes', 'Hamstrings', 'Machine'),
  ('Reverse Hyperextension', 'Hamstrings/Glutes', 'Glutes', 'Hamstrings, Back', 'Machine'),
  ('45-Degree Back Extension', 'Hamstrings/Glutes', 'Hamstrings', 'Glutes, Back', 'Bodyweight'),
  ('Single-Leg RDL', 'Hamstrings/Glutes', 'Hamstrings', 'Glutes, Core', 'Dumbbell'),
  ('Kettlebell Swing', 'Hamstrings/Glutes', 'Glutes', 'Hamstrings, Back', 'Kettlebell'),
  ('Frog Pump', 'Hamstrings/Glutes', 'Glutes', null, 'Bodyweight'),
  ('Cable Hip Abduction', 'Hamstrings/Glutes', 'Glutes (medius)', null, 'Cable'),
  ('Banded Lateral Walk', 'Hamstrings/Glutes', 'Glutes (medius)', null, 'Band'),
  ('Standing Calf Raise (machine)', 'Calves', 'Calves', null, 'Machine'),
  ('Standing Calf Raise (barbell)', 'Calves', 'Calves', null, 'Barbell'),
  ('Seated Calf Raise', 'Calves', 'Calves', null, 'Machine'),
  ('Leg Press Calf Raise', 'Calves', 'Calves', null, 'Machine'),
  ('Smith Machine Calf Raise', 'Calves', 'Calves', null, 'Machine'),
  ('Single-Leg Calf Raise (bodyweight)', 'Calves', 'Calves', null, 'Bodyweight'),
  ('Single-Leg Calf Raise (dumbbell)', 'Calves', 'Calves', null, 'Dumbbell'),
  ('Donkey Calf Raise', 'Calves', 'Calves', null, 'Machine'),
  ('Calf Press on Hack Squat', 'Calves', 'Calves', null, 'Machine'),
  ('Farmer''s Carry Calf Raise', 'Calves', 'Calves', 'Forearms', 'Dumbbell'),
  ('Jump Rope', 'Calves', 'Calves', null, 'Bodyweight'),
  ('Seated Dumbbell Calf Raise', 'Calves', 'Calves', null, 'Dumbbell'),
  ('Tibia Raise (anterior)', 'Calves', 'Calves (anterior)', null, 'Bodyweight'),
  ('Standing Calf Raise (dumbbell, single)', 'Calves', 'Calves', null, 'Dumbbell'),
  ('Calf Raise on Leg Press (single-leg)', 'Calves', 'Calves', null, 'Machine'),
  ('Isometric Calf Hold', 'Calves', 'Calves', null, 'Bodyweight'),
  ('Explosive Calf Raise', 'Calves', 'Calves', null, 'Bodyweight'),
  ('Bent-Knee Seated Raise', 'Calves', 'Calves (soleus)', null, 'Machine'),
  ('Straight-Leg Standing Raise', 'Calves', 'Calves (gastrocnemius)', null, 'Barbell'),
  ('Sled Calf Push', 'Calves', 'Calves', null, 'Sled'),
  ('Barbell Curl', 'Biceps', 'Biceps', 'Forearms', 'Barbell'),
  ('EZ-Bar Curl', 'Biceps', 'Biceps', 'Forearms', 'Barbell'),
  ('Dumbbell Curl', 'Biceps', 'Biceps', 'Forearms', 'Dumbbell'),
  ('Alternating Dumbbell Curl', 'Biceps', 'Biceps', 'Forearms', 'Dumbbell'),
  ('Hammer Curl', 'Biceps', 'Biceps', 'Forearms', 'Dumbbell'),
  ('Cross-Body Hammer Curl', 'Biceps', 'Biceps', 'Forearms', 'Dumbbell'),
  ('Incline Dumbbell Curl', 'Biceps', 'Biceps', null, 'Dumbbell'),
  ('Preacher Curl (barbell)', 'Biceps', 'Biceps', null, 'Barbell'),
  ('Preacher Curl (dumbbell)', 'Biceps', 'Biceps', null, 'Dumbbell'),
  ('Preacher Curl (machine)', 'Biceps', 'Biceps', null, 'Machine'),
  ('Cable Curl', 'Biceps', 'Biceps', 'Forearms', 'Cable'),
  ('Cable Hammer Curl (rope)', 'Biceps', 'Biceps', 'Forearms', 'Cable'),
  ('Concentration Curl', 'Biceps', 'Biceps', null, 'Dumbbell'),
  ('Spider Curl', 'Biceps', 'Biceps', null, 'Barbell/Dumbbell'),
  ('Drag Curl', 'Biceps', 'Biceps', null, 'Barbell'),
  ('21s', 'Biceps', 'Biceps', 'Forearms', 'Barbell'),
  ('Reverse Curl', 'Biceps', 'Forearms', 'Biceps', 'Barbell'),
  ('Zottman Curl', 'Biceps', 'Biceps', 'Forearms', 'Dumbbell'),
  ('Behind-Back Cable Curl', 'Biceps', 'Biceps', 'Forearms', 'Cable'),
  ('Machine Bicep Curl', 'Biceps', 'Biceps', null, 'Machine'),
  ('Close-Grip Bench Press', 'Triceps', 'Triceps', 'Chest, Shoulders', 'Barbell'),
  ('Tricep Pushdown (rope)', 'Triceps', 'Triceps', null, 'Cable'),
  ('Tricep Pushdown (straight bar)', 'Triceps', 'Triceps', null, 'Cable'),
  ('Overhead Extension (dumbbell)', 'Triceps', 'Triceps', null, 'Dumbbell'),
  ('Overhead Extension (cable)', 'Triceps', 'Triceps', null, 'Cable'),
  ('Skull Crusher (barbell)', 'Triceps', 'Triceps', null, 'Barbell'),
  ('Skull Crusher (dumbbell)', 'Triceps', 'Triceps', null, 'Dumbbell'),
  ('Tricep Dips', 'Triceps', 'Triceps', 'Chest, Shoulders', 'Bodyweight'),
  ('Bench Dips', 'Triceps', 'Triceps', 'Shoulders', 'Bodyweight'),
  ('Cable Kickback', 'Triceps', 'Triceps', null, 'Cable'),
  ('Diamond Push-ups', 'Triceps', 'Triceps', 'Chest', 'Bodyweight'),
  ('JM Press', 'Triceps', 'Triceps', 'Chest', 'Barbell'),
  ('Single-Arm Overhead Extension', 'Triceps', 'Triceps', null, 'Dumbbell'),
  ('Machine Tricep Extension', 'Triceps', 'Triceps', null, 'Machine'),
  ('Tate Press', 'Triceps', 'Triceps', null, 'Dumbbell'),
  ('French Press', 'Triceps', 'Triceps', null, 'Barbell'),
  ('Rope Overhead Extension', 'Triceps', 'Triceps', null, 'Cable'),
  ('Reverse-Grip Pushdown', 'Triceps', 'Triceps', 'Forearms', 'Cable'),
  ('Bodyweight Tricep Extension (bench)', 'Triceps', 'Triceps', null, 'Bodyweight'),
  ('Landmine Tricep Extension', 'Triceps', 'Triceps', null, 'Barbell'),
  ('Plank', 'Core', 'Core', 'Shoulders', 'Bodyweight'),
  ('Side Plank', 'Core', 'Core (obliques)', 'Glutes', 'Bodyweight'),
  ('Hanging Leg Raise', 'Core', 'Core', 'Hip Flexors', 'Bodyweight'),
  ('Hanging Knee Raise', 'Core', 'Core', 'Hip Flexors', 'Bodyweight'),
  ('Cable Crunch', 'Core', 'Core', null, 'Cable'),
  ('Ab Wheel Rollout', 'Core', 'Core', 'Back, Shoulders', 'Equipment'),
  ('Weighted Sit-Up', 'Core', 'Core', 'Hip Flexors', 'Plate'),
  ('Russian Twist', 'Core', 'Core (obliques)', null, 'Plate'),
  ('Pallof Press', 'Core', 'Core (obliques)', null, 'Cable'),
  ('Bicycle Crunch', 'Core', 'Core (obliques)', 'Hip Flexors', 'Bodyweight'),
  ('V-Up', 'Core', 'Core', 'Hip Flexors', 'Bodyweight'),
  ('Toe Touches', 'Core', 'Core', null, 'Bodyweight'),
  ('Reverse Crunch', 'Core', 'Core (lower)', 'Hip Flexors', 'Bodyweight'),
  ('Dead Bug', 'Core', 'Core', null, 'Bodyweight'),
  ('Mountain Climbers', 'Core', 'Core', 'Hip Flexors, Shoulders', 'Bodyweight'),
  ('Cable Woodchopper', 'Core', 'Core (obliques)', 'Shoulders', 'Cable'),
  ('Flutter Kicks', 'Core', 'Core (lower)', 'Hip Flexors', 'Bodyweight'),
  ('Hollow Body Hold', 'Core', 'Core', null, 'Bodyweight'),
  ('Landmine Rotation', 'Core', 'Core (obliques)', 'Shoulders', 'Barbell'),
  ('Sit-Up', 'Core', 'Core', 'Hip Flexors', 'Bodyweight'),
  ('Power Clean', 'Olympic/Power', 'Full Body (Traps, Glutes, Quads)', 'Shoulders', 'Barbell'),
  ('Hang Power Clean', 'Olympic/Power', 'Full Body', 'Shoulders', 'Barbell'),
  ('Clean and Jerk', 'Olympic/Power', 'Full Body', 'Triceps, Core', 'Barbell'),
  ('Snatch', 'Olympic/Power', 'Full Body', 'Shoulders, Core', 'Barbell'),
  ('Power Snatch', 'Olympic/Power', 'Full Body', 'Shoulders', 'Barbell'),
  ('Hang Snatch', 'Olympic/Power', 'Full Body', 'Shoulders', 'Barbell'),
  ('Split Jerk', 'Olympic/Power', 'Shoulders, Quads', 'Core', 'Barbell'),
  ('Push Jerk', 'Olympic/Power', 'Shoulders', 'Triceps, Quads', 'Barbell'),
  ('Clean Pull', 'Olympic/Power', 'Back, Traps', 'Glutes', 'Barbell'),
  ('Snatch Pull', 'Olympic/Power', 'Back, Traps', 'Glutes', 'Barbell'),
  ('Muscle Snatch', 'Olympic/Power', 'Shoulders', 'Traps', 'Barbell'),
  ('Muscle Clean', 'Olympic/Power', 'Shoulders', 'Traps', 'Barbell'),
  ('Hang Clean', 'Olympic/Power', 'Full Body', 'Shoulders', 'Barbell'),
  ('Clean High Pull', 'Olympic/Power', 'Traps, Back', 'Shoulders', 'Barbell'),
  ('Snatch Balance', 'Olympic/Power', 'Quads, Shoulders', 'Core', 'Barbell'),
  ('Overhead Squat', 'Olympic/Power', 'Quads', 'Shoulders, Core', 'Barbell'),
  ('Push Press', 'Olympic/Power', 'Shoulders', 'Triceps, Quads', 'Barbell'),
  ('Jerk Balance', 'Olympic/Power', 'Quads, Shoulders', 'Core', 'Barbell'),
  ('Tall Clean', 'Olympic/Power', 'Traps, Shoulders', null, 'Barbell'),
  ('Tall Snatch', 'Olympic/Power', 'Traps, Shoulders', null, 'Barbell'),
  ('Farmer''s Carry', 'Full Body/Functional', 'Traps, Forearms', 'Core', 'Dumbbell/Kettlebell'),
  ('Suitcase Carry', 'Full Body/Functional', 'Core (obliques)', 'Forearms', 'Dumbbell'),
  ('Sled Push', 'Full Body/Functional', 'Quads', 'Glutes, Calves', 'Sled'),
  ('Sled Pull (backward)', 'Full Body/Functional', 'Quads', 'Hamstrings', 'Sled'),
  ('Sled Row', 'Full Body/Functional', 'Back', 'Biceps', 'Sled'),
  ('Kettlebell Swing', 'Full Body/Functional', 'Glutes', 'Hamstrings, Back', 'Kettlebell'),
  ('Turkish Get-Up', 'Full Body/Functional', 'Core, Shoulders', 'Glutes, Quads', 'Kettlebell'),
  ('Man Maker', 'Full Body/Functional', 'Full Body', 'Shoulders, Core', 'Dumbbell'),
  ('Battle Ropes', 'Full Body/Functional', 'Shoulders', 'Core', 'Rope'),
  ('Tire Flip', 'Full Body/Functional', 'Full Body (Quads, Back)', 'Shoulders', 'Tire'),
  ('Sandbag Carry', 'Full Body/Functional', 'Core', 'Forearms', 'Sandbag'),
  ('Yoke Walk', 'Full Body/Functional', 'Full Body (Traps, Core)', 'Quads', 'Yoke'),
  ('Zercher Carry', 'Full Body/Functional', 'Core', 'Back, Biceps', 'Barbell'),
  ('Bear Crawl', 'Full Body/Functional', 'Core', 'Shoulders', 'Bodyweight'),
  ('Burpees', 'Full Body/Functional', 'Full Body', 'Shoulders, Quads', 'Bodyweight'),
  ('Thruster', 'Full Body/Functional', 'Quads, Shoulders', 'Glutes, Triceps', 'Barbell'),
  ('Wall Ball', 'Full Body/Functional', 'Quads, Shoulders', 'Core', 'Med Ball'),
  ('Devil Press', 'Full Body/Functional', 'Full Body', 'Shoulders', 'Dumbbell'),
  ('Lateral Sled Drag', 'Full Body/Functional', 'Quads, Glutes', 'Core', 'Sled'),
  ('Log Press', 'Full Body/Functional', 'Shoulders', 'Triceps, Core', 'Log'),
  ('Box Jump', 'Explosive/Plyometric', 'Quads, Glutes', 'Calves', 'Bodyweight'),
  ('Depth Jump', 'Explosive/Plyometric', 'Quads, Glutes', 'Calves, Tendons', 'Bodyweight'),
  ('Broad Jump', 'Explosive/Plyometric', 'Glutes, Quads', 'Calves', 'Bodyweight'),
  ('Lateral Bound', 'Explosive/Plyometric', 'Glutes (medius)', 'Adductors', 'Bodyweight'),
  ('Tuck Jump', 'Explosive/Plyometric', 'Quads, Glutes', 'Calves', 'Bodyweight'),
  ('Single-Leg Bound', 'Explosive/Plyometric', 'Glutes, Quads', 'Calves', 'Bodyweight'),
  ('Skater Jump', 'Explosive/Plyometric', 'Glutes (medius)', 'Quads', 'Bodyweight'),
  ('Squat Jump', 'Explosive/Plyometric', 'Quads, Glutes', 'Calves', 'Bodyweight'),
  ('Medicine Ball Slam', 'Explosive/Plyometric', 'Core', 'Shoulders', 'Med Ball'),
  ('Medicine Ball Rotational Throw', 'Explosive/Plyometric', 'Core (obliques)', 'Shoulders', 'Med Ball'),
  ('Medicine Ball Chest Pass', 'Explosive/Plyometric', 'Chest', 'Shoulders', 'Med Ball'),
  ('Medicine Ball Overhead Throw', 'Explosive/Plyometric', 'Shoulders', 'Core', 'Med Ball'),
  ('Depth Drop', 'Explosive/Plyometric', 'Quads, Glutes', 'Calves', 'Bodyweight'),
  ('Lateral Box Jump', 'Explosive/Plyometric', 'Glutes (medius)', 'Quads', 'Bodyweight'),
  ('Split Jump (jumping lunge)', 'Explosive/Plyometric', 'Quads, Glutes', 'Calves', 'Bodyweight'),
  ('Bounding', 'Explosive/Plyometric', 'Glutes, Hamstrings', 'Calves', 'Bodyweight'),
  ('Hurdle Hops', 'Explosive/Plyometric', 'Quads, Glutes', 'Calves', 'Bodyweight'),
  ('Box Jump Step-Down', 'Explosive/Plyometric', 'Quads', 'Glutes', 'Bodyweight'),
  ('Reactive Broad Jump', 'Explosive/Plyometric', 'Glutes, Quads', 'Calves', 'Bodyweight'),
  ('Consecutive Box Jumps', 'Explosive/Plyometric', 'Quads, Glutes', 'Calves', 'Bodyweight')
on conflict (name) do nothing;

-- ============================================================
-- Body tracking (weight & body fat over time)
-- ============================================================

create table if not exists public.body_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  recorded_at date not null default current_date,
  weight_kg numeric,
  body_fat_pct numeric,
  created_at timestamptz not null default now(),
  unique (user_id, recorded_at)
);

alter table public.body_metrics enable row level security;

create policy "users can view their own body metrics"
  on public.body_metrics for select
  to authenticated
  using (user_id = auth.uid());

create policy "users can log their own body metrics"
  on public.body_metrics for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "users can update their own body metrics"
  on public.body_metrics for update
  to authenticated
  using (user_id = auth.uid());

create policy "users can delete their own body metrics"
  on public.body_metrics for delete
  to authenticated
  using (user_id = auth.uid());
-- Level Up Athletics — migration 007: Motivation content library.
-- Run this in the SQL Editor after 006_body_metrics.sql has been applied.
-- Safe to run more than once.

create table if not exists public.motivation_content (
  id uuid primary key default gen_random_uuid(),
  content_type text not null check (content_type in ('quote', 'video', 'podcast')),
  body text unique,
  author text,
  url text,
  tags text[] not null default '{}',
  created_at timestamptz not null default now()
);

alter table public.motivation_content enable row level security;

drop policy if exists "motivation content is viewable by authenticated users" on public.motivation_content;
create policy "motivation content is viewable by authenticated users"
  on public.motivation_content for select
  to authenticated
  using (true);

insert into public.motivation_content (content_type, body, author, tags) values
  ('quote', 'Hard work beats talent when talent doesn''t work hard.', 'Tim Notke', '{}'),
  ('quote', 'I''ve failed over and over and over again in my life and that is why I succeed.', 'Michael Jordan', '{"Michael Jordan","basketball"}'),
  ('quote', 'Obstacles don''t have to stop you. If you run into a wall, don''t turn around and give up. Figure out how to climb it, go through it, or work around it.', 'Michael Jordan', '{"Michael Jordan","basketball"}'),
  ('quote', 'It''s not whether you get knocked down, it''s whether you get up.', 'Vince Lombardi', '{"football"}'),
  ('quote', 'You miss 100% of the shots you don''t take.', 'Wayne Gretzky', '{"Wayne Gretzky","hockey"}'),
  ('quote', 'The more difficult the victory, the greater the happiness in winning.', 'Pelé', '{"Pele","soccer","football"}'),
  ('quote', 'Champions keep playing until they get it right.', 'Billie Jean King', '{"tennis"}'),
  ('quote', 'I hated every minute of training, but I said, Don''t quit. Suffer now and live the rest of your life as a champion.', 'Muhammad Ali', '{"boxing"}'),
  ('quote', 'Set your goals high, and don''t stop till you get there.', 'Bo Jackson', '{}'),
  ('quote', 'You can''t put a limit on anything. The more you dream, the farther you get.', 'Michael Phelps', '{"Michael Phelps","swimming"}'),
  ('quote', 'It always seems impossible until it''s done.', 'Nelson Mandela', '{}'),
  ('quote', 'The difference between the impossible and the possible lies in a person''s determination.', 'Tommy Lasorda', '{"baseball"}'),
  ('quote', 'Success is no accident. It is hard work, perseverance, learning, studying, sacrifice and most of all, love of what you are doing.', 'Pelé', '{"Pele","soccer","football"}'),
  ('quote', 'A champion is defined not by their wins but by how they can recover when they fall.', 'Serena Williams', '{"Serena Williams","tennis"}'),
  ('quote', 'You have to expect things of yourself before you can do them.', 'Michael Jordan', '{"Michael Jordan","basketball"}'),
  ('quote', 'Talent wins games, but teamwork and intelligence win championships.', 'Michael Jordan', '{"Michael Jordan","basketball"}'),
  ('quote', 'The harder the battle, the sweeter the victory.', 'Les Brown', '{}'),
  ('quote', 'Winners are not people who never fail, but people who never quit.', 'Edwin Louis Cole', '{}'),
  ('quote', 'Play every game as if it''s your last.', 'Bruce Lee', '{}'),
  ('quote', 'Pressure is a privilege.', 'Billie Jean King', '{"tennis"}')
on conflict (body) do nothing;


-- ===== migration 008: nutrition =====
-- Level Up Athletics — migration 008: Nutrition (custom food library + meal diary).
-- Run this in the SQL Editor after 007_motivation.sql has been applied.
-- Safe to run more than once.

create table if not exists public.foods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  serving_label text not null default 'serving',
  calories integer not null default 0,
  protein_g integer not null default 0,
  carbs_g integer not null default 0,
  fat_g integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.meal_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  food_id uuid references public.foods (id) on delete set null,
  logged_date date not null default current_date,
  meal_type text not null check (meal_type in ('breakfast', 'lunch', 'dinner', 'snack')),
  name text not null,
  servings numeric not null default 1,
  calories integer not null default 0,
  protein_g integer not null default 0,
  carbs_g integer not null default 0,
  fat_g integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.foods enable row level security;
alter table public.meal_logs enable row level security;

drop policy if exists "users can view their own foods" on public.foods;
create policy "users can view their own foods"
  on public.foods for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "users can create their own foods" on public.foods;
create policy "users can create their own foods"
  on public.foods for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "users can update their own foods" on public.foods;
create policy "users can update their own foods"
  on public.foods for update
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "users can delete their own foods" on public.foods;
create policy "users can delete their own foods"
  on public.foods for delete
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "users can view their own meal logs" on public.meal_logs;
create policy "users can view their own meal logs"
  on public.meal_logs for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "users can create their own meal logs" on public.meal_logs;
create policy "users can create their own meal logs"
  on public.meal_logs for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "users can delete their own meal logs" on public.meal_logs;
create policy "users can delete their own meal logs"
  on public.meal_logs for delete
  to authenticated
  using (user_id = auth.uid());

-- ===== migration 009: running =====
-- Level Up Athletics — migration 009: Running (manual run log + PRs).
-- Run this in the SQL Editor after 008_nutrition.sql has been applied.
-- Safe to run more than once.

create table if not exists public.runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  run_date date not null default current_date,
  distance_km numeric not null,
  duration_seconds integer not null,
  rpe integer check (rpe is null or (rpe between 1 and 10)),
  shoe text,
  notes text,
  created_at timestamptz not null default now()
);

alter table public.runs enable row level security;

drop policy if exists "users can view their own runs" on public.runs;
create policy "users can view their own runs"
  on public.runs for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "users can create their own runs" on public.runs;
create policy "users can create their own runs"
  on public.runs for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "users can delete their own runs" on public.runs;
create policy "users can delete their own runs"
  on public.runs for delete
  to authenticated
  using (user_id = auth.uid());

-- ===== migration 010: training =====
-- Level Up Athletics — migration 010: Training (sport skill library + logging).
-- Run this in the SQL Editor after 009_running.sql has been applied.
-- Safe to run more than once.

create table if not exists public.skills (
  id uuid primary key default gen_random_uuid(),
  sport text not null,
  name text not null,
  category text not null check (category in ('reps', 'timed', 'rating', 'binary', 'notes')),
  unit_label text not null default '',
  created_by uuid references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create unique index if not exists skills_system_unique on public.skills (sport, name) where created_by is null;

create table if not exists public.skill_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  skill_id uuid not null references public.skills (id) on delete cascade,
  logged_date date not null default current_date,
  value numeric,
  notes text,
  created_at timestamptz not null default now()
);

alter table public.skills enable row level security;
alter table public.skill_logs enable row level security;

drop policy if exists "skill library is viewable by authenticated users" on public.skills;
create policy "skill library is viewable by authenticated users"
  on public.skills for select
  to authenticated
  using (true);

drop policy if exists "users can add their own skills" on public.skills;
create policy "users can add their own skills"
  on public.skills for insert
  to authenticated
  with check (created_by = auth.uid());

drop policy if exists "users can delete their own skills" on public.skills;
create policy "users can delete their own skills"
  on public.skills for delete
  to authenticated
  using (created_by = auth.uid());

drop policy if exists "users can view their own skill logs" on public.skill_logs;
create policy "users can view their own skill logs"
  on public.skill_logs for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "users can create their own skill logs" on public.skill_logs;
create policy "users can create their own skill logs"
  on public.skill_logs for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "users can delete their own skill logs" on public.skill_logs;
create policy "users can delete their own skill logs"
  on public.skill_logs for delete
  to authenticated
  using (user_id = auth.uid());

insert into public.skills (sport, name, category, unit_label) values
  ('Basketball', 'Free throws made (out of 10)', 'reps', 'makes'),
  ('Basketball', 'Three-pointers made (out of 10)', 'reps', 'makes'),
  ('Basketball', 'Suicide sprint time', 'timed', 'seconds'),
  ('Basketball', 'Ball handling self-rating', 'rating', '/10'),
  ('Basketball', 'Defensive slide drill passed', 'binary', 'pass/fail'),
  ('Soccer', 'Juggles in a row', 'reps', 'touches'),
  ('Soccer', 'Shots on target (out of 10)', 'reps', 'makes'),
  ('Soccer', '40-yard sprint time', 'timed', 'seconds'),
  ('Soccer', 'First-touch self-rating', 'rating', '/10'),
  ('Soccer', 'Passing accuracy drill passed', 'binary', 'pass/fail'),
  ('Football', '40-yard dash time', 'timed', 'seconds'),
  ('Football', 'Catches made (out of 10)', 'reps', 'makes'),
  ('Football', 'Route-running self-rating', 'rating', '/10'),
  ('Football', 'Footwork drill passed', 'binary', 'pass/fail'),
  ('Baseball', 'Batting practice hits (out of 10)', 'reps', 'hits'),
  ('Baseball', 'Throwing velocity self-rating', 'rating', '/10'),
  ('Baseball', '60-yard dash time', 'timed', 'seconds'),
  ('Baseball', 'Fielding drill passed', 'binary', 'pass/fail'),
  ('Volleyball', 'Serves in (out of 10)', 'reps', 'in'),
  ('Volleyball', 'Approach jump self-rating', 'rating', '/10'),
  ('Volleyball', 'Passing drill passed', 'binary', 'pass/fail'),
  ('Tennis', 'Serves in (out of 10)', 'reps', 'in'),
  ('Tennis', 'Rally consistency self-rating', 'rating', '/10'),
  ('Tennis', 'Baseline footwork drill passed', 'binary', 'pass/fail'),
  ('Track & Field', '100m sprint time', 'timed', 'seconds'),
  ('Track & Field', '400m sprint time', 'timed', 'seconds'),
  ('Track & Field', 'Long jump distance', 'reps', 'ft'),
  ('Swimming', '100m freestyle time', 'timed', 'seconds'),
  ('Swimming', 'Turn technique self-rating', 'rating', '/10'),
  ('Wrestling', 'Takedown drill reps', 'reps', 'reps'),
  ('Wrestling', 'Sprawl drill passed', 'binary', 'pass/fail'),
  ('Hockey', 'Shots on target (out of 10)', 'reps', 'makes'),
  ('Hockey', 'Skating stride self-rating', 'rating', '/10'),
  ('General', 'Vertical jump height', 'reps', 'in'),
  ('General', '40-yard sprint time', 'timed', 'seconds'),
  ('General', 'Agility ladder drill passed', 'binary', 'pass/fail'),
  ('General', 'Mental focus self-rating', 'rating', '/10'),
  ('General', 'Film breakdown notes', 'notes', '')
on conflict (sport, name) where created_by is null do nothing;

-- ===== migration 011: film study =====
-- Level Up Athletics — migration 011: Film Study (sessions + timestamped clips).
-- Run this in the SQL Editor after 010_training.sql has been applied.
-- Safe to run more than once.

create table if not exists public.film_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  video_url text not null,
  opponent text,
  session_date date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists public.film_clips (
  id uuid primary key default gen_random_uuid(),
  film_session_id uuid not null references public.film_sessions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  timestamp_seconds integer not null default 0,
  note text not null,
  tag text,
  created_at timestamptz not null default now()
);

alter table public.film_sessions enable row level security;
alter table public.film_clips enable row level security;

drop policy if exists "users can view their own film sessions" on public.film_sessions;
create policy "users can view their own film sessions"
  on public.film_sessions for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "users can create their own film sessions" on public.film_sessions;
create policy "users can create their own film sessions"
  on public.film_sessions for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "users can delete their own film sessions" on public.film_sessions;
create policy "users can delete their own film sessions"
  on public.film_sessions for delete
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "users can view their own film clips" on public.film_clips;
create policy "users can view their own film clips"
  on public.film_clips for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "users can create their own film clips" on public.film_clips;
create policy "users can create their own film clips"
  on public.film_clips for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "users can delete their own film clips" on public.film_clips;
create policy "users can delete their own film clips"
  on public.film_clips for delete
  to authenticated
  using (user_id = auth.uid());

-- ===== migration 012: personal schedule =====
-- Level Up Athletics — migration 012: personal Schedule (distinct from team events).
-- Run this in the SQL Editor after 011_film_study.sql has been applied.
-- Safe to run more than once.

create table if not exists public.scheduled_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  scheduled_date date not null,
  session_type text not null check (session_type in ('weight_room', 'run', 'skill', 'game', 'film_study', 'rest')),
  title text,
  notes text,
  is_completed boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.scheduled_sessions enable row level security;

drop policy if exists "users can view their own scheduled sessions" on public.scheduled_sessions;
create policy "users can view their own scheduled sessions"
  on public.scheduled_sessions for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "users can create their own scheduled sessions" on public.scheduled_sessions;
create policy "users can create their own scheduled sessions"
  on public.scheduled_sessions for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "users can update their own scheduled sessions" on public.scheduled_sessions;
create policy "users can update their own scheduled sessions"
  on public.scheduled_sessions for update
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "users can delete their own scheduled sessions" on public.scheduled_sessions;
create policy "users can delete their own scheduled sessions"
  on public.scheduled_sessions for delete
  to authenticated
  using (user_id = auth.uid());

-- ===== migration 013: athlete passport =====
-- Level Up Athletics — migration 013: Verified Athlete Passport (shareable read-only stats page).
-- Run this in the SQL Editor after 012_schedule.sql has been applied.
-- Safe to run more than once.

create table if not exists public.athlete_passports (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  slug text not null unique,
  is_public boolean not null default false,
  snapshot jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.athlete_passports enable row level security;

drop policy if exists "passports are viewable when public or owned" on public.athlete_passports;
create policy "passports are viewable when public or owned"
  on public.athlete_passports for select
  to public
  using (is_public = true or user_id = auth.uid());

drop policy if exists "users can create their own passport" on public.athlete_passports;
create policy "users can create their own passport"
  on public.athlete_passports for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "users can update their own passport" on public.athlete_passports;
create policy "users can update their own passport"
  on public.athlete_passports for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ===== migration 014: training skill library (replaces migration 010) =====
-- Level Up Athletics — migration 014: Training skill library (schema + curated drills).
-- Run this in the SQL Editor after 013_passport.sql has been applied.
-- This REPLACES the skills/skill_logs tables created in migration 010 with a richer
-- model: each drill is tagged with one of 17 universal log types (see
-- src/lib/logTypes.ts for the field schema per type) instead of the old 5-category
-- scheme. Safe to run more than once.
-- Dropping skill_logs here is intentional: the old 5-category log shape (reps/
-- timed/rating/binary/notes) is being replaced by the richer per-log-type data
-- shape below, so any rows logged under the old schema cannot carry over as-is.
-- Note: the 195 drills seeded below are a curated starter library written for
-- this app (13 sports x ~15 drills each, including MMA and Boxing). They are not
-- a reconstruction of any external spreadsheet — athletes can add their own
-- drills from the Training tab for anything not covered here.

drop table if exists public.skill_logs cascade;
drop table if exists public.skills cascade;

create table public.skills (
  id uuid primary key default gen_random_uuid(),
  external_id text unique,
  sport text not null,
  name text not null,
  subcategory text not null default '',
  skill_trained text,
  log_type text not null check (
    log_type in ('MA', 'TGT', 'RAT', 'CNT', 'CLK', 'SPR', 'INT', 'DUR', 'HLD', 'VEL', 'MAX', 'SR', 'SRW', 'LDD', 'RND', 'QLT', 'LRN')
  ),
  created_by uuid references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.skill_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  skill_id uuid not null references public.skills (id) on delete cascade,
  logged_date date not null default current_date,
  duration_min numeric,
  rpe integer check (rpe is null or (rpe between 1 and 10)),
  data jsonb not null default '{}'::jsonb,
  notes text,
  video_url text,
  created_at timestamptz not null default now()
);

alter table public.skills enable row level security;
alter table public.skill_logs enable row level security;

drop policy if exists "skill library is viewable by authenticated users" on public.skills;
create policy "skill library is viewable by authenticated users"
  on public.skills for select
  to authenticated
  using (true);

drop policy if exists "users can add their own skills" on public.skills;
create policy "users can add their own skills"
  on public.skills for insert
  to authenticated
  with check (created_by = auth.uid());

drop policy if exists "users can delete their own skills" on public.skills;
create policy "users can delete their own skills"
  on public.skills for delete
  to authenticated
  using (created_by = auth.uid());

drop policy if exists "users can view their own skill logs" on public.skill_logs;
create policy "users can view their own skill logs"
  on public.skill_logs for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "users can create their own skill logs" on public.skill_logs;
create policy "users can create their own skill logs"
  on public.skill_logs for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "users can delete their own skill logs" on public.skill_logs;
create policy "users can delete their own skill logs"
  on public.skill_logs for delete
  to authenticated
  using (user_id = auth.uid());

-- 195 curated drills across 13 sports (Basketball, Soccer, Football, Baseball,
-- Volleyball, Tennis, Track & Field, Swimming, Wrestling, Hockey, MMA, Boxing,
-- General), ~15 each, spanning all 17 log types.
insert into public.skills (external_id, sport, name, subcategory, skill_trained, log_type) values
  ('BB-001', 'Basketball', 'Free throws (sets of 10)', 'Shooting', 'Free-throw consistency', 'MA'),
  ('BB-002', 'Basketball', 'Spot-up 3-pointers', 'Shooting', 'Catch-and-shoot range', 'MA'),
  ('BB-003', 'Basketball', 'Catch-and-shoot off a screen', 'Shooting', 'Footwork into the catch', 'MA'),
  ('BB-004', 'Basketball', 'Mikan drill', 'Finishing', 'Reps in a fixed window', 'CNT'),
  ('BB-005', 'Basketball', 'Full-court sprint (suicides)', 'Conditioning', 'Court-length speed', 'CLK'),
  ('BB-006', 'Basketball', 'Ball-handling combo series', 'Ball Handling', 'Hand speed and control', 'QLT'),
  ('BB-007', 'Basketball', '1-on-0 finishing package', 'Finishing', 'Reps and layup packages', 'SR'),
  ('BB-008', 'Basketball', 'Defensive slide shuttle', 'Defense', 'Lateral quickness', 'CLK'),
  ('BB-009', 'Basketball', 'Vertical jump test', 'Athleticism', 'Explosive power', 'MAX'),
  ('BB-010', 'Basketball', 'Free throws under fatigue', 'Shooting', 'Composure late in games', 'MA'),
  ('BB-011', 'Basketball', 'Pick-and-roll reads', 'IQ', 'Decision making', 'QLT'),
  ('BB-012', 'Basketball', '5-on-5 scrimmage', 'Team Play', 'Live reps', 'RND'),
  ('BB-013', 'Basketball', 'Game film breakdown', 'Film Study', 'Self and opponent tendencies', 'LRN'),
  ('BB-014', 'Basketball', 'Conditioning circuit', 'Conditioning', 'Game-speed endurance', 'DUR'),
  ('BB-015', 'Basketball', 'Resistance band lateral walks', 'Defense', 'Hip strength', 'SR'),
  ('SC-001', 'Soccer', 'Juggling', 'Ball Control', 'First touch and control', 'CNT'),
  ('SC-002', 'Soccer', 'Shooting accuracy (target zones)', 'Shooting', 'Placement under pressure', 'TGT'),
  ('SC-003', 'Soccer', 'First touch under pressure', 'Ball Control', 'Receiving skill', 'QLT'),
  ('SC-004', 'Soccer', 'Passing accuracy (wall passes)', 'Passing', 'Short passing precision', 'TGT'),
  ('SC-005', 'Soccer', '40m sprint', 'Speed', 'Straight-line speed', 'SPR'),
  ('SC-006', 'Soccer', 'Small-sided game', 'Team Play', 'Live decision making', 'RND'),
  ('SC-007', 'Soccer', 'Dribbling slalom course', 'Ball Control', 'Close control at speed', 'CLK'),
  ('SC-008', 'Soccer', 'Free kicks on target', 'Set Pieces', 'Dead-ball accuracy', 'TGT'),
  ('SC-009', 'Soccer', 'Heading accuracy', 'Aerial', 'Timing and placement', 'TGT'),
  ('SC-010', 'Soccer', 'Shuttle interval runs', 'Conditioning', 'Repeat-sprint ability', 'INT'),
  ('SC-011', 'Soccer', '1v1 defending reps', 'Defense', 'Containing an attacker', 'SR'),
  ('SC-012', 'Soccer', 'Crossing and finishing', 'Attacking', 'Service and conversion', 'MA'),
  ('SC-013', 'Soccer', 'Match film review', 'Film Study', 'Tactical awareness', 'LRN'),
  ('SC-014', 'Soccer', 'Core stability circuit', 'Conditioning', 'Injury-resistance base', 'DUR'),
  ('SC-015', 'Soccer', 'Box jumps', 'Athleticism', 'Explosive power', 'SR'),
  ('FB-001', 'Football', '40-yard dash', 'Speed', 'Straight-line speed', 'SPR'),
  ('FB-002', 'Football', 'Route running (catches)', 'Receiving', 'Hands and separation', 'MA'),
  ('FB-003', 'Football', 'Agility ladder', 'Agility', 'Foot quickness', 'CLK'),
  ('FB-004', 'Football', 'Pro agility shuttle (5-10-5)', 'Agility', 'Change-of-direction speed', 'CLK'),
  ('FB-005', 'Football', 'Vertical jump', 'Athleticism', 'Explosive power', 'MAX'),
  ('FB-006', 'Football', 'Broad jump', 'Athleticism', 'Horizontal power', 'MAX'),
  ('FB-007', 'Football', 'Tackling technique reps', 'Defense', 'Form and leverage', 'SR'),
  ('FB-008', 'Football', '7-on-7 drills', 'Team Play', 'Live passing-game reps', 'RND'),
  ('FB-009', 'Football', 'Game film study', 'Film Study', 'Scheme recognition', 'LRN'),
  ('FB-010', 'Football', 'Position-specific footwork', 'Technique', 'Footwork fundamentals', 'QLT'),
  ('FB-011', 'Football', 'Sled push', 'Strength', 'Drive and leg power', 'LDD'),
  ('FB-012', 'Football', 'Gasser interval sprints', 'Conditioning', '4th-quarter conditioning', 'INT'),
  ('FB-013', 'Football', 'Jugs-net catch reps', 'Receiving', 'Hand-eye consistency', 'MA'),
  ('FB-014', 'Football', 'Blocking technique', 'Line Play', 'Hand placement and leverage', 'SR'),
  ('FB-015', 'Football', 'Conditioning circuit', 'Conditioning', 'Game-speed endurance', 'DUR'),
  ('BA-001', 'Baseball', 'Batting practice (hits per 10)', 'Hitting', 'Contact consistency', 'MA'),
  ('BA-002', 'Baseball', 'Bunting accuracy', 'Hitting', 'Bat control', 'TGT'),
  ('BA-003', 'Baseball', '60-yard dash', 'Speed', 'Baserunning speed', 'SPR'),
  ('BA-004', 'Baseball', 'Long toss distance/velocity', 'Throwing', 'Arm strength', 'VEL'),
  ('BA-005', 'Baseball', 'Bullpen session', 'Pitching', 'Pitch count and command', 'DUR'),
  ('BA-006', 'Baseball', 'Fielding ground balls', 'Fielding', 'Hands and footwork', 'SR'),
  ('BA-007', 'Baseball', 'Double-play turns', 'Fielding', 'Transfer speed', 'QLT'),
  ('BA-008', 'Baseball', 'Exit velocity readings', 'Hitting', 'Bat speed/power', 'VEL'),
  ('BA-009', 'Baseball', 'Batting cage reps', 'Hitting', 'Swing mechanics', 'SR'),
  ('BA-010', 'Baseball', 'Pickoff move reps', 'Pitching', 'Hold on baserunners', 'SR'),
  ('BA-011', 'Baseball', 'Game film review', 'Film Study', 'Pitch recognition/scouting', 'LRN'),
  ('BA-012', 'Baseball', 'Base-running sprints', 'Speed', 'First-step quickness', 'SPR'),
  ('BA-013', 'Baseball', 'Catching and blocking reps', 'Catching', 'Receiving fundamentals', 'SR'),
  ('BA-014', 'Baseball', 'Weighted-ball throws', 'Throwing', 'Arm strength (supervised)', 'LDD'),
  ('BA-015', 'Baseball', 'Rotational power circuit', 'Strength', 'Core/hip power', 'DUR'),
  ('VB-001', 'Volleyball', 'Serve accuracy (zones)', 'Serving', 'Placement under pressure', 'TGT'),
  ('VB-002', 'Volleyball', 'Passing rating', 'Passing', 'Serve-receive quality', 'RAT'),
  ('VB-003', 'Volleyball', 'Approach jump height', 'Attacking', 'Vertical explosiveness', 'MAX'),
  ('VB-004', 'Volleyball', 'Hitting kill rate', 'Attacking', 'Finishing ability', 'MA'),
  ('VB-005', 'Volleyball', 'Blocking reps', 'Blocking', 'Timing and hand positioning', 'SR'),
  ('VB-006', 'Volleyball', 'Setting accuracy', 'Setting', 'Consistency to target zones', 'TGT'),
  ('VB-007', 'Volleyball', 'Digging drill', 'Defense', 'Reps in a fixed window', 'CNT'),
  ('VB-008', 'Volleyball', 'Small-sided scrimmage', 'Team Play', 'Live reps', 'RND'),
  ('VB-009', 'Volleyball', 'Serve-receive under pressure', 'Passing', 'Composure in-system', 'RAT'),
  ('VB-010', 'Volleyball', 'Match film review', 'Film Study', 'Tendencies and tactics', 'LRN'),
  ('VB-011', 'Volleyball', 'Plyometric jump circuit', 'Athleticism', 'Explosive power', 'SR'),
  ('VB-012', 'Volleyball', 'Core and shoulder stability', 'Conditioning', 'Injury resistance', 'DUR'),
  ('VB-013', 'Volleyball', 'Footwork ladder', 'Movement', 'Court speed', 'CLK'),
  ('VB-014', 'Volleyball', 'Overhead throw velocity', 'Attacking', 'Arm swing power', 'VEL'),
  ('VB-015', 'Volleyball', 'Transition defense drill', 'Defense', 'Reading the attack', 'QLT'),
  ('TN-001', 'Tennis', 'Serve accuracy (box targets)', 'Serving', 'Placement consistency', 'TGT'),
  ('TN-002', 'Tennis', 'Serve speed', 'Serving', 'Power', 'VEL'),
  ('TN-003', 'Tennis', 'Rally consistency', 'Groundstrokes', 'Shots in a row without an error', 'CNT'),
  ('TN-004', 'Tennis', 'Groundstroke accuracy', 'Groundstrokes', 'Depth and placement', 'TGT'),
  ('TN-005', 'Tennis', 'Footwork ladder', 'Movement', 'Court speed', 'CLK'),
  ('TN-006', 'Tennis', 'Baseline sprint shuttle', 'Conditioning', 'Lateral recovery speed', 'CLK'),
  ('TN-007', 'Tennis', 'Match play sets', 'Team Play', 'Live competitive reps', 'RND'),
  ('TN-008', 'Tennis', 'Return-of-serve reps', 'Returning', 'Reaction and placement', 'QLT'),
  ('TN-009', 'Tennis', 'Volley accuracy', 'Net Play', 'Touch and placement', 'TGT'),
  ('TN-010', 'Tennis', 'Serve-and-volley pattern', 'Net Play', 'Transition to net', 'QLT'),
  ('TN-011', 'Tennis', 'Match film review', 'Film Study', 'Opponent patterns', 'LRN'),
  ('TN-012', 'Tennis', 'Core and rotational strength', 'Conditioning', 'Power base', 'SR'),
  ('TN-013', 'Tennis', 'Endurance baseline rally', 'Conditioning', 'Rally endurance', 'DUR'),
  ('TN-014', 'Tennis', 'Court-sprint intervals', 'Conditioning', 'Repeat-sprint ability', 'INT'),
  ('TN-015', 'Tennis', 'Overhead smash reps', 'Groundstrokes', 'Put-away shot', 'MA'),
  ('TF-001', 'Track & Field', '100m sprint time', 'Sprints', 'Top-end speed', 'SPR'),
  ('TF-002', 'Track & Field', '400m time', 'Sprints', 'Speed endurance', 'SPR'),
  ('TF-003', 'Track & Field', 'Long jump distance', 'Jumps', 'Horizontal power', 'MAX'),
  ('TF-004', 'Track & Field', 'High jump height', 'Jumps', 'Vertical technique and power', 'MAX'),
  ('TF-005', 'Track & Field', 'Shot put distance', 'Throws', 'Rotational/linear power', 'MAX'),
  ('TF-006', 'Track & Field', 'Hurdle technique reps', 'Hurdles', 'Stride pattern and clearance', 'QLT'),
  ('TF-007', 'Track & Field', 'Block starts', 'Sprints', 'Reaction and acceleration', 'CLK'),
  ('TF-008', 'Track & Field', '200m interval repeats', 'Sprints', 'Speed endurance', 'INT'),
  ('TF-009', 'Track & Field', 'Relay baton exchange', 'Relays', 'Exchange zone timing', 'QLT'),
  ('TF-010', 'Track & Field', 'Distance tempo run', 'Distance', 'Aerobic base', 'DUR'),
  ('TF-011', 'Track & Field', 'Plyometric bounding', 'Jumps', 'Elastic power', 'SR'),
  ('TF-012', 'Track & Field', 'Weight-room power lifts', 'Strength', 'Posterior-chain power', 'SRW'),
  ('TF-013', 'Track & Field', 'Technique film review', 'Film Study', 'Form breakdown', 'LRN'),
  ('TF-014', 'Track & Field', 'Pole vault approach runs', 'Jumps', 'Approach consistency', 'QLT'),
  ('TF-015', 'Track & Field', 'Javelin throw distance', 'Throws', 'Throwing power/technique', 'MAX'),
  ('SW-001', 'Swimming', '50m freestyle time', 'Sprints', 'Top-end speed', 'SPR'),
  ('SW-002', 'Swimming', '100m time', 'Sprints', 'Speed endurance', 'SPR'),
  ('SW-003', 'Swimming', 'Interval sets (e.g. 10x100)', 'Intervals', 'Repeat-swim capacity', 'INT'),
  ('SW-004', 'Swimming', 'Turn and technique reps', 'Technique', 'Wall efficiency', 'QLT'),
  ('SW-005', 'Swimming', 'Dryland strength circuit', 'Strength', 'Pulling/kicking power', 'SRW'),
  ('SW-006', 'Swimming', 'Starts off the block', 'Starts', 'Reaction and entry', 'CLK'),
  ('SW-007', 'Swimming', 'Endurance distance swim', 'Distance', 'Aerobic base', 'DUR'),
  ('SW-008', 'Swimming', 'Stroke-count per lap', 'Technique', 'Efficiency per lap', 'CNT'),
  ('SW-009', 'Swimming', 'Isolated kick set', 'Intervals', 'Leg-specific conditioning', 'INT'),
  ('SW-010', 'Swimming', 'Race-pace simulation', 'Sprints', 'Competition readiness', 'SPR'),
  ('SW-011', 'Swimming', 'Stroke film analysis', 'Film Study', 'Technique breakdown', 'LRN'),
  ('SW-012', 'Swimming', 'Core stability circuit', 'Conditioning', 'Body-line strength', 'DUR'),
  ('SW-013', 'Swimming', 'Pull set (paddles)', 'Intervals', 'Upper-body pulling power', 'INT'),
  ('SW-014', 'Swimming', 'Breathing pattern drill', 'Technique', 'Bilateral breathing control', 'QLT'),
  ('SW-015', 'Swimming', 'Relay exchange timing', 'Relays', 'Exchange-zone reaction', 'CLK'),
  ('WR-001', 'Wrestling', 'Live takedown reps', 'Takedowns', 'Setup and finish', 'SR'),
  ('WR-002', 'Wrestling', 'Sprawl drill', 'Defense', 'Reaction to a shot', 'CLK'),
  ('WR-003', 'Wrestling', 'Live wrestling rounds', 'Live Go', 'Competitive reps', 'RND'),
  ('WR-004', 'Wrestling', 'Escape/reversal reps', 'Bottom Position', 'Getting back to neutral', 'SR'),
  ('WR-005', 'Wrestling', 'Mat conditioning circuit', 'Conditioning', 'Match-pace endurance', 'DUR'),
  ('WR-006', 'Wrestling', 'Pummeling drill', 'Hand Fighting', 'Reps in a time window', 'CNT'),
  ('WR-007', 'Wrestling', 'Shot entry technique', 'Takedowns', 'Level change and penetration', 'QLT'),
  ('WR-008', 'Wrestling', 'Bridge and neck strength', 'Strength', 'Neck/bridge resilience', 'SRW'),
  ('WR-009', 'Wrestling', 'Sprint intervals', 'Conditioning', 'Weight-class conditioning', 'INT'),
  ('WR-010', 'Wrestling', 'Opponent film breakdown', 'Film Study', 'Tendency scouting', 'LRN'),
  ('WR-011', 'Wrestling', 'Grip-strength hold', 'Strength', 'Hand-fighting endurance', 'HLD'),
  ('WR-012', 'Wrestling', 'Situational live wrestling', 'Live Go', 'Scoreboard situations', 'RND'),
  ('WR-013', 'Wrestling', 'Stance and motion drill', 'Fundamentals', 'Base and movement', 'QLT'),
  ('WR-014', 'Wrestling', 'Sled drags', 'Strength', 'Leg drive and power', 'LDD'),
  ('WR-015', 'Wrestling', 'Top-position riding reps', 'Top Position', 'Control and turns', 'SR'),
  ('HK-001', 'Hockey', 'Shooting accuracy (targets)', 'Shooting', 'Placement precision', 'TGT'),
  ('HK-002', 'Hockey', 'Shots on net', 'Shooting', 'Finishing rate', 'MA'),
  ('HK-003', 'Hockey', 'Skating sprint', 'Skating', 'Top-end speed', 'SPR'),
  ('HK-004', 'Hockey', 'Agility edgework drill', 'Skating', 'Edge control', 'CLK'),
  ('HK-005', 'Hockey', 'Passing accuracy', 'Passing', 'Tape-to-tape precision', 'TGT'),
  ('HK-006', 'Hockey', 'Small-area games', 'Team Play', 'Puck battles in tight space', 'RND'),
  ('HK-007', 'Hockey', 'Stickhandling reps', 'Puck Skills', 'Hands and control at speed', 'QLT'),
  ('HK-008', 'Hockey', 'Shot velocity readings', 'Shooting', 'Shot power', 'VEL'),
  ('HK-009', 'Hockey', 'Conditioning skate intervals', 'Conditioning', 'Shift-length power', 'INT'),
  ('HK-010', 'Hockey', 'Faceoff reps', 'Faceoffs', 'Win percentage technique', 'SR'),
  ('HK-011', 'Hockey', 'Game film review', 'Film Study', 'Positioning and systems', 'LRN'),
  ('HK-012', 'Hockey', 'Core and balance circuit', 'Conditioning', 'On-ice stability', 'DUR'),
  ('HK-013', 'Hockey', 'Off-ice sprint test', 'Speed', 'Dryland speed baseline', 'SPR'),
  ('HK-014', 'Hockey', 'Defensive positioning drill', 'Defense', 'Gap control', 'QLT'),
  ('HK-015', 'Hockey', 'Off-ice sled push', 'Strength', 'Leg drive for skating', 'LDD'),
  ('MMA-001', 'MMA', 'Shadowboxing rounds', 'Striking', 'Footwork and combinations', 'RND'),
  ('MMA-002', 'MMA', 'Heavy bag combinations', 'Striking', 'Power and combo fluency', 'SR'),
  ('MMA-003', 'MMA', 'Live takedown reps', 'Wrestling', 'Setup and finish', 'SR'),
  ('MMA-004', 'MMA', 'Sparring rounds', 'Striking', 'Live striking exchanges', 'RND'),
  ('MMA-005', 'MMA', 'Grappling live rounds', 'Grappling', 'Live scrambles', 'RND'),
  ('MMA-006', 'MMA', 'Clinch work', 'Clinch', 'Control and knee strikes', 'SR'),
  ('MMA-007', 'MMA', 'Pad work combinations', 'Striking', 'Coach-called combos', 'QLT'),
  ('MMA-008', 'MMA', 'Sprawl drill', 'Wrestling', 'Takedown defense', 'CLK'),
  ('MMA-009', 'MMA', 'Conditioning circuit', 'Conditioning', 'Fight-pace endurance', 'DUR'),
  ('MMA-010', 'MMA', 'Submission chain drilling', 'Submissions', 'Flow between attacks', 'SR'),
  ('MMA-011', 'MMA', 'Fight film study', 'Film Study', 'Opponent tendencies', 'LRN'),
  ('MMA-012', 'MMA', 'Grip-strength hold', 'Grappling', 'Grip endurance', 'HLD'),
  ('MMA-013', 'MMA', 'Round-interval training (3 on/1 off)', 'Conditioning', 'Fight-pace intervals', 'INT'),
  ('MMA-014', 'MMA', 'Weighted carries', 'Strength', 'Functional strength', 'LDD'),
  ('MMA-015', 'MMA', 'Reaction drill', 'Striking', 'Visual reaction speed', 'CLK'),
  ('BX-001', 'Boxing', 'Shadowboxing rounds', 'Fundamentals', 'Footwork and combinations', 'RND'),
  ('BX-002', 'Boxing', 'Heavy bag rounds', 'Power', 'Power output and stamina', 'RND'),
  ('BX-003', 'Boxing', 'Mitt work combinations', 'Technique', 'Coach-called combos', 'QLT'),
  ('BX-004', 'Boxing', 'Jump rope intervals', 'Conditioning', 'Footwork and conditioning', 'INT'),
  ('BX-005', 'Boxing', 'Sparring rounds', 'Live Go', 'Live exchanges', 'RND'),
  ('BX-006', 'Boxing', 'Footwork ladder', 'Movement', 'Foot speed', 'CLK'),
  ('BX-007', 'Boxing', 'Slip-and-roll defense drill', 'Defense', 'Head movement', 'QLT'),
  ('BX-008', 'Boxing', 'Conditioning circuit', 'Conditioning', 'Fight-pace endurance', 'DUR'),
  ('BX-009', 'Boxing', 'Punch-output count', 'Power', 'Output in a fixed round', 'CNT'),
  ('BX-010', 'Boxing', 'Fight film study', 'Film Study', 'Opponent tendencies', 'LRN'),
  ('BX-011', 'Boxing', 'Core and rotational power', 'Strength', 'Punch-power base', 'SRW'),
  ('BX-012', 'Boxing', 'Reaction-bag drill', 'Defense', 'Timing and reflexes', 'CLK'),
  ('BX-013', 'Boxing', 'Roadwork run', 'Conditioning', 'Aerobic base', 'DUR'),
  ('BX-014', 'Boxing', 'Isometric guard hold', 'Fundamentals', 'Guard endurance', 'HLD'),
  ('BX-015', 'Boxing', 'Weighted bag carries', 'Strength', 'Functional conditioning', 'LDD'),
  ('GN-001', 'General', '40-yard sprint', 'Speed', 'Straight-line speed', 'SPR'),
  ('GN-002', 'General', 'Vertical jump', 'Athleticism', 'Explosive power', 'MAX'),
  ('GN-003', 'General', 'Broad jump', 'Athleticism', 'Horizontal power', 'MAX'),
  ('GN-004', 'General', 'Agility ladder', 'Agility', 'Foot quickness', 'CLK'),
  ('GN-005', 'General', 'Plank hold', 'Core', 'Core endurance', 'HLD'),
  ('GN-006', 'General', 'Bodyweight circuit', 'Strength', 'General strength base', 'SR'),
  ('GN-007', 'General', 'Weight-room power lifts', 'Strength', 'Posterior-chain power', 'SRW'),
  ('GN-008', 'General', 'Sled push', 'Strength', 'Leg drive and power', 'LDD'),
  ('GN-009', 'General', 'Interval sprints', 'Conditioning', 'Repeat-sprint ability', 'INT'),
  ('GN-010', 'General', 'Mobility and flexibility session', 'Recovery', 'Range of motion', 'DUR'),
  ('GN-011', 'General', 'Mental focus and visualization', 'Mental', 'Pre-competition prep', 'LRN'),
  ('GN-012', 'General', 'Jump-rope count', 'Conditioning', 'Footwork endurance', 'CNT'),
  ('GN-013', 'General', 'Single-leg balance hold', 'Stability', 'Proprioception and balance', 'HLD'),
  ('GN-014', 'General', 'Reaction drill', 'Agility', 'Visual reaction speed', 'CLK'),
  ('GN-015', 'General', 'Grip-strength hold', 'Strength', 'Grip endurance', 'HLD')
on conflict (external_id) do nothing;

-- ===== migration 015: training sessions =====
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

-- ===== migration 016: GPS route storage =====
-- Level Up Athletics — migration 016: GPS route storage for Running.
-- Run this in the SQL Editor after 015_training_sessions.sql has been applied.
-- Safe to run more than once.

alter table public.runs add column if not exists route jsonb;

-- ===== migration 017: WHOOP integration =====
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
