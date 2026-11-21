-- Run ONCE in the Supabase SQL editor AFTER deploying (needs your public URL + CRON_SECRET).
-- Replace the two placeholders, then run. Free on Supabase; fires every minute.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'mimi-tick',
  '* * * * *',
  $$
  select net.http_post(
    url := 'https://YOUR-APP.vercel.app/api/cron/tick',
    headers := jsonb_build_object('Authorization', 'Bearer YOUR_CRON_SECRET'),
    timeout_milliseconds := 20000
  );
  $$
);
-- To stop it: select cron.unschedule('mimi-tick');
