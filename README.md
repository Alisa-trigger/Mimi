# Yaad

A calm, gentle memory and reminder assistant. Talk to it in English or Roman Urdu (text or voice) in the web app (installable PWA) or WhatsApp. It keeps your lists, reminds you on time, checks in on you daily, and can optionally tell a trusted person if you need support.

**Stack (all free tier):** Next.js 16 (App Router, TS) · Tailwind 4 · Supabase (Postgres + RLS + Google auth + pg_cron) · Groq (LLM + Whisper) · Web Push · WhatsApp Cloud API · Google Tasks/Calendar · Resend.

## Architecture
```
WhatsApp webhook ─┐
PWA chat / voice ─┼─►  handleMessage(userId, text, source)   src/lib/brain
                  │       1. hard-coded crisis path (before any LLM)
                  │       2. rule-based: alert yes/no · "tell Sara I need help" · check-in numbers
                  │       3. LLM -> validated JSON action (zod) -> executor -> DB
                  │       4. keyword fallback when the LLM is down or rate-limited
pg_cron (1/min) ──►  /api/cron/tick: reminders · re-nudge once · check-ins · opt-in no-response alerts
```
The LLM never touches the database; it proposes an action and the backend validates and executes it.

## Run it
See **SETUP.md** (local) and **DEPLOY.md** (production).
```bash
npm install && npm run dev      # app
npm run tick                    # local scheduler (second terminal)
npm test                        # 87 offline tests
```
Rename the product in one place: `src/config/app.ts`.

## Safety design
- Trusted-contact alerts are **opt-in, off by default**, per-contact consent, rule-based (never LLM mood-guessing), and email only. Emails never include messages or mood.
- Crisis phrases get a fixed reply with the Umang helpline (0311-7786264). Yaad never counsels or diagnoses.
- RLS on every table; tokens encrypted with AES-256-GCM; secrets server-side only.
