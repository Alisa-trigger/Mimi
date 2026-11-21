-- Phases 5-8: Google sync, check-ins, trusted-contact confirmation state

alter table public.integrations add column if not exists google_calendar_enabled boolean not null default false;
alter table public.reminders    add column if not exists google_event_id text;

-- "You seem low, want me to let Sara know?" waits here for the user's yes/no.
alter table public.users
  add column if not exists pending_alert_reason text,
  add column if not exists pending_alert_at timestamptz;

-- One row per check-in prompt we sent (de-dupes the scheduler, tracks responses).
create table if not exists public.checkin_prompts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  slot_date date not null,
  slot_time text not null,
  sent_at timestamptz not null default now(),
  responded_at timestamptz,
  unique (user_id, slot_date, slot_time)
);
create index if not exists checkin_prompts_user_idx on public.checkin_prompts (user_id, sent_at desc);
alter table public.checkin_prompts enable row level security;
create policy checkin_prompts_select on public.checkin_prompts for select using (user_id = auth.uid());
-- writes: server only (service role)
