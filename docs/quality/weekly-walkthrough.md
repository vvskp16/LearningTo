# Weekly whole-app walkthrough

Status: active from 2026-12-27. Run by the founder's Sunday scheduled task for the agent setup re-review, set up from the main channel; that task's prompt should name this file. Owner: the session that task starts.

## At a glance

- **Once a week, someone walks the whole app the way a learner would, outside any pull request.** Reviews per change never look at the app as a whole, which is how the missing app shell (escape E-3) and the missing transitions (E-2) went unseen.
- **The walker is a breaker, not the builder.** Use the [breaker role](../../.claude/agents/breaker.md): a live browser, or video recorded with `scripts/ui-break.mjs` against production or the seeded stack. Stills alone make the walkthrough blocked.
- **It checks three things**: the main journeys with the stress set, every surface against [conventions](../design/conventions.md), and every open row of the [escape log](escapes.md).
- **It ends in numbers**: the week's escape rate goes at the top of the scorecard, and each new problem becomes a finding with an owner.

## The journeys

Walk each at 390 and 1440 px, as a new learner (fresh browser) and as a returning one:

1. **First visit.** Land on Home, find what to do in five seconds, start a skill, solve one problem.
2. **Learn.** Answer right and wrong, ask for every hint, change help back and forth, move to the next problem, reload, leave and come Back.
3. **Return after a break.** A learner with due recalls opens the app, recalls one, pauses one, removes one and undoes it.
4. **Check.** Start the due checks, finish them, and see the garden change.
5. **Move around.** Every link in the sidebar or menu, Back and Forward through all of them, the drawer on a phone, the sidebar folded and open.

For each step apply the [stress set](../../.agents/skills/quality-loop/SKILL.md#the-stress-set), and watch the video for transitions, jumps and text said twice.

## Steps

1. Read the last week's [escape log](escapes.md) rows and the merged pull requests since the last walkthrough.
2. Record the journeys: `bash scripts/review-stack.sh` in the background, then `node scripts/ui-break.mjs --widths=390,1440`; or, in a cloud session without a browser, fetch the latest `ui-shots/pr-<n>` branch for the newest merged pull request and watch its `break/` videos. Note which build you walked.
3. Walk the five journeys above. For each surface, compare with its row in [conventions](../design/conventions.md) and note any departure with no written reason.
4. Check each open escape: is its guard in place and does it pass in CI?
5. Write `docs/quality/walkthroughs/<date>.md` with the build, the source (live or video), findings by severity with evidence (video file and time), and the conventions rows that need updating.
6. Fill the week's row in the [escape rate table](escapes.md#escape-rate-by-week): problems the founder found first that week, problems the agents found first (Blocker and Major findings in the week's `.reviews/` records plus this walkthrough's findings), and the rate.
7. Put the escape rate at the top of the scorecard, before the process rows.
