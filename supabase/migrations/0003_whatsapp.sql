-- Phase 4: WhatsApp linking + webhook de-duplication
alter table public.integrations
  add column if not exists whatsapp_link_code text,
  add column if not exists whatsapp_link_expires timestamptz;

-- Meta retries webhooks; remember message ids so we never process one twice.
create table if not exists public.whatsapp_seen (
  id text primary key,
  created_at timestamptz not null default now()
);
alter table public.whatsapp_seen enable row level security; -- no client policies: server only
