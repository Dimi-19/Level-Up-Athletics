-- Level Up Athletics — migration 016: GPS route storage for Running.
-- Run this in the SQL Editor after 015_training_sessions.sql has been applied.
-- Safe to run more than once.

alter table public.runs add column if not exists route jsonb;
