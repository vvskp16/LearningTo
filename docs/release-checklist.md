# Release checklist

Status: everything under Open was still open on 2026-12-23, as far as the repository and GitHub show.

## At a glance

- **When to use it.** Before LearningTo is opened to real learners with Google sign-in and phone reminders.
- **Who.** Sign-in settings, privacy wording, merges and production database changes are the founder's. Agents prepare and check.
- **How to tick.** Tick an item only once it has been seen done. Settings made in Google, Supabase or Vercel don't show in the repository, so tick those by hand.
- **Biggest gap found.** [Pull request 32](https://github.com/vvskp16/LearningTo/pull/32) has no web app manifest, so iPhone reminders probably can't be turned on.

## Open

### Privacy

Why: storing a learner's Google account needs a clear notice, consent and deletion under India's [Digital Personal Data Protection Act, 2023](https://www.indiacode.nic.in/bitstream/123456789/22037/2/a2023-22.pdf).

- [ ] Write and publish a privacy page. Cover the Google name, email and picture held by Supabase, the garden, reminder device details, and that typed coach messages go to OpenAI and may be read to improve the coach ([coach evals](../apps/api/evals/README.md)).
- [ ] Approve the consent and deletion wording in pull request 32.
- [ ] Add the privacy page link on Google's consent screen.

### Google sign-in

Full steps and setting names: `docs/architecture/sign-in-and-reminders.md`, which arrives with pull request 32.

- [ ] Create the Google OAuth client and consent screen. Authorized domains: `learningto.vercel.app` and `bhguoauedzfymadvetha.supabase.co` (not bare `supabase.co`).
- [ ] Turn on the Google provider in Supabase and set the site and redirect URLs.
- [ ] Press "Publish app" to move the consent screen from Testing to In production. Testing admits only [listed test users, up to 100](https://support.google.com/cloud/answer/15549945).

### Merge and set up

- [ ] Merge [pull request 31](https://github.com/vvskp16/LearningTo/pull/31) and apply migration 0008 straight after.
- [ ] Point pull request 32 at `main`, merge it and apply migration 0009 straight after.
- [ ] Set the Supabase, reminder, cron and VAPID settings in both Vercel projects.

### Phone reminders

- [ ] Add a web app manifest with `display: standalone`. iPhone allows web push only for [Home Screen web apps](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/) set up this way.

### Check on the live app

- [ ] Sign in with Google and open the same garden on a second device.
- [ ] Delete the account and confirm the sign-in is gone from Supabase.
- [ ] Turn reminders on and receive one, on Android and on iPhone.
- [ ] Type a real message to the coach and read its reply.

### Decide

- [ ] Demo clock in production (`LEARNINGTO_ALLOW_TIME_TRAVEL=true`): keep or turn off. It lets a learner move their own clock forward, so a check can open early and count as delayed recall.

## Done

- [x] Model key set in production and the first live coach evals passed, 15 of 15, on 2026-12-23 ([coach evals](../apps/api/evals/README.md)).
