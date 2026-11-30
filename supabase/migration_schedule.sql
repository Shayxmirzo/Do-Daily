-- Migration: Add schedule_type, last_completed_date, streak to tasks
-- Run this in the Supabase SQL Editor

do $$ begin
  create type public.task_schedule_type as enum ('once', 'daily', 'habit');
exception when duplicate_object then null;
end $$;

alter table public.tasks
  add column if not exists schedule_type public.task_schedule_type not null default 'once',
  add column if not exists last_completed_date date,
  add column if not exists streak integer not null default 0;

create index if not exists idx_tasks_schedule_type on public.tasks(schedule_type);

