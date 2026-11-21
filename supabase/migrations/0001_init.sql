-- Mimi: initial schema + Row Level Security
-- Run in Supabase Dashboard > SQL Editor (or `supabase db push`).

create extension if not exists pgcrypto;

-- ───────────────────────── Tables ─────────────────────────

create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  name text,
  timezone text not null default 'Asia/Karachi',
  language_pref text not null default 'auto' check (language_pref in ('auto', 'en', 'ur')),
  checkin_times text[] not null default array['10:00', '20:00'],
  renotify_minutes int not null default 15,
  created_at timestamptz not null default now()
);

create table public.lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  name text not null,
  show_on_request boolean not null default false,
  last_used_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create unique index lists_user_name_uniq on public.lists (user_id, lower(name));

create table public.items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.lists (id) on delete cascade,
  text text not null,
  note text,
  done boolean not null default false,
  created_at timestamptz not null default now(),
  done_at timestamptz
);
create index items_list_idx on public.items (list_id, done);

create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  text text not null,
  due_at timestamptz not null,               -- always UTC
  rrule text,                                 -- RFC 5545 RRULE, null = one-time
  timezone text not null default 'Asia/Karachi',
  status text not null default 'pending'
    check (status in ('pending', 'sent', 'done', 'snoozed', 'cancelled')),
  google_task_id text,
  last_notified_at timestamptz,
  renotified_at timestamptz,                  -- the single re-nudge; never more than once
  acknowledged_at timestamptz,
  created_at timestamptz not null default now()
);
-- The scheduler's hot path: "what is due and not yet handled?"
create index reminders_due_idx on public.reminders (status, due_at);
create index reminders_user_idx on public.reminders (user_id, due_at);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  text text not null,
  created_at timestamptz not null default now()
);
create index notes_user_idx on public.notes (user_id, created_at desc);

create table public.checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  mood smallint check (mood between 1 and 5),
  text text,
  created_at timestamptz not null default now()
);
create index checkins_user_idx on public.checkins (user_id, created_at desc);

create table public.trusted_contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  name text not null,
  relationship text,
  phone text,
  email text,
  consent_enabled boolean not null default false,   -- OPT-IN ONLY
  created_at timestamptz not null default now()
);

create table public.alert_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  trigger_type text not null check (trigger_type in ('mood_low', 'no_response', 'explicit')),
  threshold int,                                    -- mood<=N, or hours of silence
  enabled boolean not null default false,
  unique (user_id, trigger_type)
);

create table public.alert_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  contact_id uuid references public.trusted_contacts (id) on delete set null,
  reason text not null,
  sent_at timestamptz not null default now()
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  source text not null check (source in ('whatsapp', 'pwa')),
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);
create index messages_user_idx on public.messages (user_id, created_at desc);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  endpoint text not null unique,
  keys jsonb not null,                              -- { p256dh, auth }
  created_at timestamptz not null default now()
);

create table public.integrations (
  user_id uuid primary key references public.users (id) on delete cascade,
  google_refresh_token_enc text,                    -- AES-GCM encrypted app-side
  whatsapp_number text unique
);

-- Pre-launch waitlist for the future Pro / native app. Public insert goes through
-- the API route (service role); nobody can read it from the client.
create table public.waitlist (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  phone_type text check (phone_type in ('android', 'iphone', 'other')),
  note text,
  created_at timestamptz not null default now()
);

-- ───────────────────────── Row Level Security ─────────────────────────

alter table public.users             enable row level security;
alter table public.lists             enable row level security;
alter table public.items             enable row level security;
alter table public.reminders         enable row level security;
alter table public.notes             enable row level security;
alter table public.checkins          enable row level security;
alter table public.trusted_contacts  enable row level security;
alter table public.alert_rules       enable row level security;
alter table public.alert_log         enable row level security;
alter table public.messages          enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.integrations      enable row level security;
alter table public.waitlist          enable row level security;

-- users: row id == auth uid
create policy users_select on public.users for select using (id = auth.uid());
create policy users_update on public.users for update using (id = auth.uid()) with check (id = auth.uid());
-- (rows are created by the signup trigger; deleting happens via auth user deletion)

-- Full owner access on tables that carry user_id.
do $$
declare t text;
begin
  foreach t in array array[
    'lists', 'reminders', 'notes', 'checkins',
    'trusted_contacts', 'alert_rules', 'messages', 'push_subscriptions'
  ] loop
    execute format('create policy %I on public.%I for select using (user_id = auth.uid())', t || '_select', t);
    execute format('create policy %I on public.%I for insert with check (user_id = auth.uid())', t || '_insert', t);
    execute format('create policy %I on public.%I for update using (user_id = auth.uid()) with check (user_id = auth.uid())', t || '_update', t);
    execute format('create policy %I on public.%I for delete using (user_id = auth.uid())', t || '_delete', t);
  end loop;
end $$;

-- alert_log: the user may read their history, but only the server writes it.
create policy alert_log_select on public.alert_log for select using (user_id = auth.uid());

-- items: ownership is inherited from the parent list.
create policy items_select on public.items for select
  using (exists (select 1 from public.lists l where l.id = list_id and l.user_id = auth.uid()));
create policy items_insert on public.items for insert
  with check (exists (select 1 from public.lists l where l.id = list_id and l.user_id = auth.uid()));
create policy items_update on public.items for update
  using (exists (select 1 from public.lists l where l.id = list_id and l.user_id = auth.uid()))
  with check (exists (select 1 from public.lists l where l.id = list_id and l.user_id = auth.uid()));
create policy items_delete on public.items for delete
  using (exists (select 1 from public.lists l where l.id = list_id and l.user_id = auth.uid()));

-- integrations (encrypted tokens) and waitlist: RLS on, NO client policies.
-- Only the server (service role, which bypasses RLS) can touch them.

-- ───────────────────────── Signup trigger ─────────────────────────
-- On first Google sign-in: create the profile row + default lists.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.users (id, name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name')
  );

  insert into public.lists (user_id, name, show_on_request)
  values
    (new.id, 'Store', false),
    (new.id, 'Pharmacy', false),
    (new.id, 'Home', false),
    (new.id, 'To-do', false);

  insert into public.integrations (user_id) values (new.id);

  -- Alert rules exist but are OFF until the user opts in.
  insert into public.alert_rules (user_id, trigger_type, threshold, enabled)
  values
    (new.id, 'mood_low', 1, false),
    (new.id, 'no_response', 24, false),
    (new.id, 'explicit', null, false);

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
