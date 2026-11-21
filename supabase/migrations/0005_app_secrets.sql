-- Server-only key/value store for app secrets (e.g. the WhatsApp token), so they don't depend
-- on copy-pasting long strings into hosting dashboards. Values are AES-256-GCM encrypted.
create table if not exists public.app_secrets (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
alter table public.app_secrets enable row level security; -- no policies: only the service role can read/write
