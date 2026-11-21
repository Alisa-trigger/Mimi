# Mimi: Setup (Phase 1)

Everything here is free-tier.

## 1. Install & run
```bash
npm install
cp .env.example .env.local      # Windows PowerShell: copy .env.example .env.local
npm run dev                     # http://localhost:3000
```

## 2. Supabase
1. https://supabase.com → New project (free). Pick a region near you.
2. **Project Settings → API**: copy the Project URL, the `anon` key and the `service_role` key into `.env.local`
   (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`).
   The service-role key is secret. Never commit it or put it in client code.
3. **SQL Editor**: paste all of `supabase/migrations/0001_init.sql` and run it.
4. **Authentication → URL Configuration**: Site URL `http://localhost:3000`;
   add Redirect URL `http://localhost:3000/auth/callback` (add your Vercel URL too when you deploy).

## 3. Google sign-in
1. https://console.cloud.google.com → create a project → **APIs & Services → OAuth consent screen**
   (External; add yourself as a test user while in testing mode).
2. **Credentials → Create OAuth client ID → Web application**.
   Authorized redirect URI: `https://ekjqfvroutphsabdhaqf.supabase.co/auth/v1/callback`
3. Supabase → **Authentication → Providers → Google**: enable, paste Client ID + Secret.

## 4. Generate secrets
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"   # TOKEN_ENCRYPTION_KEY
node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"      # CRON_SECRET
```

## 5. Verify Phase 1
- `/` shows the landing page; submit the waitlist form and check the `waitlist` table.
- `/login` → Google → lands on `/home`; the `users`, `lists` (4 defaults), `alert_rules` rows exist.
- **RLS check:** sign in with a second Google account; in the SQL editor confirm each user only
  sees their own rows when queried through the app (or run
  `set role authenticated; select set_config('request.jwt.claims','{"sub":"<uid>"}',true); select * from lists;`).
- Signed out, visiting `/home` redirects to `/login`.

## Notes
- Rename the product in one place: `src/config/app.ts`.
- Next.js 16 renamed `middleware` to `proxy` (`src/proxy.ts`).
- Free Supabase projects pause after ~7 days of inactivity. Visit the dashboard to wake them.

---

# Phase 2-4 setup

## Run the new migrations
SQL Editor: run `supabase/migrations/0002_phase2_3.sql`, then `0003_whatsapp.sql`.

## Local testing
```bash
npm run dev      # terminal 1
npm run tick     # terminal 2: stands in for the production scheduler
```
- Settings → **Turn on notifications** → **Send test notification**. It reports whether the push left the server.
- Even with OS notifications blocked, due reminders appear as an in-app banner.
- `node scripts/groq-check.mjs` verifies your Groq key, chat model and Whisper. If chat replies feel "dumb", the model name may be retired: set `GROQ_MODEL` in `.env.local`.

## WhatsApp (free test number)
1. https://developers.facebook.com → Create app → type **Business** → add the **WhatsApp** product.
2. WhatsApp → API Setup: copy the **Phone number ID** and a **token**. The temporary token lasts 24h. For a permanent one:
   Business Settings → Users → **System users** → add → generate token with `whatsapp_business_messaging` + `whatsapp_business_management`.
3. Add your own number under "To" (test numbers can message only up to 5 verified numbers).
4. App Settings → Basic: copy **App Secret** → `WHATSAPP_APP_SECRET`. Pick any random string for `WHATSAPP_VERIFY_TOKEN`.
5. Fill `.env.local`: `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_PUBLIC_NUMBER`.
6. Meta needs a public HTTPS URL. Locally: `npx localtunnel --port 3000` (or ngrok), then
   WhatsApp → Configuration → Callback URL `https://<tunnel>/api/whatsapp/webhook` + your verify token → subscribe to **messages**.
7. In the app: Settings → **Link WhatsApp**, then send `link 123456` from WhatsApp.

Replies are free inside the 24h window. Mimi never *starts* WhatsApp messages (that needs paid templates).

---

# Phase 5-8 setup

## Run migration 0004
SQL Editor: run `supabase/migrations/0004_phases5to8.sql` (Google calendar flag, check-in prompts, alert confirmation state).

## Google Tasks + Calendar sync
Your Google Cloud project (same one used for sign-in):
1. **APIs & Services → Library**: enable **Google Tasks API** and **Google Calendar API**.
2. **Credentials → your OAuth client → Authorized redirect URIs**: add
   `http://localhost:3000/api/google/callback` (and `https://YOUR-APP.vercel.app/api/google/callback` after deploying).
3. **OAuth consent screen → Data access / Scopes**: add `.../auth/tasks` and `.../auth/calendar.events`.
   While the app is in *Testing*, add yourself under **Test users**. Google shows an "unverified app" warning; click Advanced → Continue.
   (Testing-mode refresh tokens expire after 7 days. Publish the app, or just reconnect, to avoid that.)
4. Copy the Client ID / Secret into `.env.local` (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`), restart `npm run dev`.
5. Settings → **Connect Google**. New reminders then appear in Google Tasks (and Calendar if you tick it); marking one done in Mimi completes it in Tasks.

## Email alerts for trusted contacts (Resend, free)
1. https://resend.com → API Keys → create → `RESEND_API_KEY`.
2. **Free-tier limit:** without a verified domain you can only send to *your own Resend account email*. To email real contacts, verify a domain (needs a domain you own) and set `RESEND_FROM`.
   For testing, add yourself as the trusted contact using your Resend account email.
3. SMS/WhatsApp alerts are intentionally not built: they cost money.

## Test the check-ins
Check-ins arrive at 10:00 and 20:00 (your timezone; change in Settings). To test now, set a check-in time 2 minutes from now in Settings, keep `npm run tick` running, and watch for the notification, an assistant message in Chat, and a card on the Check-ins page. Replying `3` in chat records a mood.

## Tests
```bash
npm test                                   # 87 offline tests
LIVE_LLM=1 npx vitest run tests/intent.live.test.ts   # ~4 min, uses free Groq quota (8k tokens/min)
```
