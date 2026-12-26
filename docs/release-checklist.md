# Release checklist

Status: everything under Open was still open on 2026-12-24, as far as the repository and GitHub show.

## At a glance

- **When to use it.** Before LearningTo is opened to real learners with Google sign-in and phone reminders.
- **Who.** Sign-in settings, privacy wording, merges and production database changes are the founder's. Agents prepare and check.
- **How to tick.** Tick an item only once it has been seen done. Settings made in Google, Supabase or Vercel don't show in the repository, so tick those by hand.
- **Not live yet.** The coach chat is live ([pull request 30](https://github.com/vvskp16/LearningTo/pull/30), [35](https://github.com/vvskp16/LearningTo/pull/35)). The calm check list ([31](https://github.com/vvskp16/LearningTo/pull/31)) and sign-in with reminders ([32](https://github.com/vvskp16/LearningTo/pull/32)) are still open drafts.

## Open

### GitHub Actions

- [x] GitHub checks run again (Dec 25). From Dec 24 no job started ("recent account payments have failed or your spending limit needs to be increased"); CI now uses fewer minutes (pull request 38).

### Privacy

Why: storing a learner's Google account needs a clear notice, consent and deletion under India's [Digital Personal Data Protection Act, 2023](https://www.indiacode.nic.in/bitstream/123456789/22037/2/a2023-22.pdf).

- [ ] Write and publish a privacy page. Cover the Google name, email and picture held by Supabase, the garden, reminder device details, and that typed coach messages go to OpenAI and may be read to improve the coach ([coach evals](../apps/api/evals/README.md)).
- [x] Consent and deletion wording approved with the merge of pull request 32 (Dec 25): "Google shares your name, email and picture with Supabase, our sign-in service. Delete it all from the menu."
- [ ] Add the privacy page link on Google's consent screen.

### Google sign-in

Full steps and setting names: `docs/architecture/sign-in-and-reminders.md`.

- [ ] Create the Google OAuth client and consent screen. Authorized domains: `learningto.vercel.app` and `bhguoauedzfymadvetha.supabase.co` (not bare `supabase.co`).
- [ ] Turn on the Google provider in Supabase and set the site and redirect URLs.
- [ ] Press "Publish app" to move the consent screen from Testing to In production. Testing admits only [listed test users, up to 100](https://support.google.com/cloud/answer/15549945).

### Merge and set up

- [x] Skill maps (pull request 23) merged on Dec 24 and migration 0008 (`map_links`) applied; production is at 0008.
- [x] Calm check list ([pull request 31](https://github.com/vvskp16/LearningTo/pull/31)) merged on Dec 25 (b7cb96a), with migration 0009 (`skill_pause`) applied just before; production is at 0009 and both Vercel projects are live on b7cb96a.
- [x] Sign-in and reminders ([pull request 32](https://github.com/vvskp16/LearningTo/pull/32)) merged on Dec 25 (fe9770b), with migration 0010 (`accounts_reminders`, row-level security on like every other table) applied just before; production is at 0010. F6 and F9 kept as watch items by the founder.
- [x] Set the Supabase, reminder, cron and VAPID settings in both Vercel projects (founder, Dec 23; names checked in Vercel).

### Check on the live app

- [ ] Apply migration 0011 (`claim_keys`, `model_calls`), just before or after merging the security fixes.
- [ ] Set a monthly spending limit at OpenAI. The app's own daily ceiling (`LEARNINGTO_MODEL_DAILY_CAP`) is a second guard, not the only one.
- [ ] Sign in with Google and open the same garden on a second device.
- [ ] Delete the account and confirm the sign-in is gone from Supabase.
- [ ] Turn reminders on and receive one, on Android and on iPhone. iPhone allows web push only for [Home Screen web apps](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/); the manifest it needs is live since Dec 25.
- [ ] Type a real message to the coach and read its reply.
- [ ] Run the [coach evals](../apps/api/evals/README.md) against the real model. Pull request 35 changed the cases and no live run has followed it. A run on 2026-12-24 [did not start](https://github.com/vvskp16/LearningTo/actions/runs/51503949657): GitHub billing.

### Decide

- [ ] Demo clock in production (`LEARNINGTO_ALLOW_TIME_TRAVEL=true`): keep or turn off. It lets a learner move their own clock forward, so a check can open early and count as delayed recall.

## Done

- [x] Coach chat live: the model words replies to typed messages (pull requests 30 and 35).
- [x] Model key set in production, and live coach evals passed 28 of 28 on pull request 30 ([run](https://github.com/vvskp16/LearningTo/actions/runs/51288176971), 2026-12-23).
