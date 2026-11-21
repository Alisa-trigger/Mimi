-- Phase 2/3: onboarding flag
alter table public.users add column if not exists onboarded boolean not null default false;
