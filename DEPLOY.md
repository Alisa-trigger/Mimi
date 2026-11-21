# Deploying Yaad (all free tier)

## 1. Push to GitHub
```bash
git add -A && git commit -m "message" && git push
```
`.env.local` is git-ignored. Never commit it.

## 2. Vercel (Hobby, free)
1. https://vercel.com → Add New → Project → import your GitHub repo. Framework: Next.js (auto).
2. **Environment Variables**: copy every key from `.env.local`. Set `NEXT_PUBLIC_SITE_URL` to your Vercel URL
   (e.g. `https://yaad.vercel.app`). `NEXT_PUBLIC_*` values are public by design; everything else is secret.
3. Deploy.

## 3. Point the services at your live URL
| Service | Setting |
|---|---|
| Supabase → Auth → URL Configuration | Site URL = your Vercel URL; add `https://YOUR-APP.vercel.app/auth/callback` to Redirect URLs |
| Google Cloud → OAuth client | Redirect URIs: `https://<project-ref>.supabase.co/auth/v1/callback` (sign-in) and `https://YOUR-APP.vercel.app/api/google/callback` (Tasks sync) |
| Meta → WhatsApp → Configuration | Callback `https://YOUR-APP.vercel.app/api/whatsapp/webhook` + your verify token; subscribe to `messages` |

## 4. Start the scheduler (this is what makes reminders & check-ins fire)
Vercel Hobby cron runs only once a day, so Supabase `pg_cron` does the every-minute job.
Edit `supabase/cron.sql`: replace `YOUR-APP.vercel.app` and `YOUR_CRON_SECRET` (the same `CRON_SECRET` as in Vercel), run it in the SQL editor.
Verify: SQL editor → `select * from cron.job_run_details order by start_time desc limit 5;` shows status `succeeded`.
Stop it any time: `select cron.unschedule('yaad-tick');`

## 5. Install on the phone (PWA)
- **Android (Chrome):** open the site → menu → *Install app*.
- **iPhone (iOS 16.4+):** open in **Safari** → Share → *Add to Home Screen* → open from the home screen → Settings → *Turn on notifications*. (iOS only allows web push for installed apps.)

## Free-tier things to know
- **Supabase** pauses a free project after ~7 days of no use. Open the dashboard to wake it.
- **Groq**: ~8k tokens/min, ~1000 requests/day. The brain falls back to a keyword parser when limited.
- **WhatsApp test number**: max 5 verified recipient numbers; temporary token lasts 24h (use a System User token).
- **WhatsApp** replies are free only inside 24h of the user's last message. Yaad never starts WhatsApp conversations.
- **Resend** free sender only emails your own account address until you verify a domain.
- **Google OAuth in Testing mode**: tokens expire after 7 days and only listed test users can connect.

## Privacy checklist before real users
- Add a privacy policy and terms; state this is **not** medical or emergency care.
- Voice: Chrome's live dictation sends audio to Google; the Whisper path sends it to Groq. Say so.
- Message content is never logged to analytics. Server logs contain only error codes.
- "Delete all my data" (Settings) deletes the auth user and cascades to every table.
