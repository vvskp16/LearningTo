# Sign-in and reminders

Status: built on the `claude/bring-back` pull request, off until the founder sets it up (2026-12-23).

## At a glance

- **What it does.** Learners start as guests. After the first sitting they can save their garden with Google sign-in and turn on phone reminders: at most one a day, in the morning, only when a check is ready. Design rules: [Bringing learners back](../design/design-system.md#bringing-learners-back-phone-reminders-and-google-sign-in-decision-2026-12-23).
- **Off by default.** With the settings below unset, nothing about sign-in or reminders shows, and the reminder job does nothing.
- **What we keep.** `accounts` holds the Supabase Auth user id and the garden id; `push_subscriptions` holds each device's push endpoint and keys. The email stays in Supabase Auth. Nothing about a learner travels in a reminder.
- **Founder's steps.** Google Cloud, Supabase and Vercel settings, the production migration, and the consent wording are his; they are listed below.

## How it works

1. **Sign-in.** The browser does PKCE by hand (`apps/web/lib/auth/account.ts`): Supabase Auth's `/auth/v1/authorize?provider=google`, back to `/auth/callback`, then `/auth/v1/token?grant_type=pkce`. No Supabase session is kept in the browser.
2. **When the offer shows.** Once, after the first sitting ends: the learner presses Stop in Learn, or comes back after six hours. It is not shown mid-sitting, and once seen it is not shown again on its own; the menu keeps "Save your garden" for later.
3. **Saving the garden.** The callback sends the access token once to `POST /api/learners/{id}/account`. The API asks Supabase's `/auth/v1/user` who it is and keeps only the user id (`services/accounts.py`). Only a sign-in whose sole provider is Google is accepted, so email sign-up in Supabase can't be used to make an account; turn that provider off in Supabase as well (Authentication, Sign In / Providers, Email). The first sign-in moves the guest garden to a new id, so its old private link stops working. Only the browser that started a garden can save it: it keeps a claim key that the garden link does not carry (a garden started before claim keys is claimed by the first browser already keeping it). Opening a garden link asks before it replaces the garden in the browser. A later sign-in on another device merges that device's guest garden into the account's: a skill keeps its earlier planting, a concept keeps the memory with more held checks, every answer and every map link is kept.
4. **Reminders.** The browser asks for notification permission only after a press, subscribes with the VAPID public key and registers the device (`POST /api/learners/{id}/reminders`; needs a saved garden, and only the browsers' own push services are accepted as the address, `reminders.PUSH_ENDPOINT`). Once a day Vercel calls `/cron/reminders` on the web app (`apps/web/vercel.json`, 03:30 UTC = 09:00 in India). It asks the API which devices have a check ready and weren't reminded on the learner's today (`GET /api/internal/reminders`), sends each an empty, VAPID-signed push (`apps/web/lib/reminders/send.ts`), and reports sent and gone devices. The service worker (`apps/web/public/sw.js`) shows "A check is ready in your garden." and opens Home.
5. **Tests.** `apps/api/tests/test_accounts.py`; `apps/web/lib/reminders/send.test.ts`; `apps/web/e2e/signin.spec.ts`, which runs against a stand-in for Supabase Auth and Google in `apps/api/tests/workbench_server.py`. A real push service can't run in CI, so turning reminders on in a browser is checked by hand.

## Settings

| Where | Name | Value |
| --- | --- | --- |
| Vercel `learningto-api` | `LEARNINGTO_SUPABASE_URL` | `https://bhguoauedzfymadvetha.supabase.co` |
| Vercel `learningto-api` | `LEARNINGTO_SUPABASE_PUBLISHABLE_KEY` | The project's publishable key (Supabase, Project Settings, API Keys) |
| Vercel `learningto-api` | `LEARNINGTO_SUPABASE_SECRET_KEY` | The project's secret key, so "Delete my account" also deletes the Google sign-in from Supabase Auth. Sign-in stays off until it is set, so no account can be made that can't be fully deleted |
| Vercel `learningto-api` and `learningto` | `LEARNINGTO_REMINDER_SECRET` | One long random string, the same on both |
| Vercel `learningto` | `CRON_SECRET` | A long random string; Vercel sends it to the cron route |
| Vercel `learningto` | `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | A VAPID key pair (see below) |

Make a VAPID pair once, on any computer with Node: `npx web-push generate-vapid-keys` prints a public and a private key. Keep the private key secret.

## Founder's steps before it goes live

1. **Google Cloud** (console.cloud.google.com): create a project, set up the OAuth consent screen (External, app name LearningTo, support email), then Credentials, Create OAuth client ID, Web application. Authorized JavaScript origin: `https://learningto.vercel.app`. Authorized redirect URI: `https://bhguoauedzfymadvetha.supabase.co/auth/v1/callback`.
2. **Supabase**: Authentication, Sign In / Providers, Google: turn it on and paste the client ID and secret. Authentication, URL Configuration: Site URL `https://learningto.vercel.app`; add `https://learningto.vercel.app/auth/callback` to the redirect URLs.
3. **Consent and deletion wording** for storing a learner's Google account under India's [Digital Personal Data Protection Act, 2023](https://www.indiacode.nic.in/bitstream/123456789/22037/2/a2023-22.pdf). Drafted, awaiting the founder's approval: by every sign-in button, "Google shares your name, email and picture with Supabase, our sign-in service. Delete it all from the menu." (`PRIVACY_LINE`, `components/account/Account.tsx`). The earlier draft said LearningTo keeps only an ID, which was true of LearningTo's own tables but not of Supabase Auth, which keeps the Google profile ([Supabase, Auth users](https://supabase.com/docs/guides/auth/users)). "Delete my account and garden" in the account entry asks the learner to sign in with the same Google account once more, then deletes the garden on every device and the sign-in in Supabase (`POST /api/learners/{id}/account/delete` with that fresh token).
4. **Production database**: migrations 0008 (whole-skill pause) and 0009 (`accounts`, `push_subscriptions`) after the pull requests merge.
5. **Vercel settings** in the table above.
