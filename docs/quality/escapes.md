# Escape log

Status: active. Started 2026-12-22, after the founder found three problems in one session that every agent had missed. Owner: whoever fixes the problem adds the row.

## At a glance

- **An escape is a problem the founder (or any learner) found before the agents did.** Bugs, confusing screens, missing motion, layouts that ignore what people know, process holes. Each gets one row below, the day it is reported.
- **Every row names the layer that should have caught it and the guard the fix left behind**: a test, a rule, a check or a journey that would now catch it. A fix without a guard is not done. `node scripts/check-escapes.mjs` (run in CI) fails when a row has no guard or names a file that does not exist.
- **Each guard must actually catch it.** Before closing a row, show the guard failing on the code before the fix (a test committed red first, or the old behaviour reproduced in a unit test of the rule), and say where in the guard's file.
- **The headline number is the escape rate**: problems the founder found first, out of all problems found that week (his plus the Blocker and Major findings in the week's `.reviews/` records and failing tests that caught a real bug). The agent setup scorecard leads with it; its process rows come second. The aim is for this to fall week by week.
- **Read before you review.** Reviewers and the breaker read the open rows and the last few guards before a review, so the same kind of miss is looked for next time.

## Escape rate by week

The weekly re-review (Sundays) fills a row from the log below and the week's review records.

| Week starting | Found by the founder first | Found by the agents first | Escape rate | Note |
| --- | --- | --- | --- | --- |
| 2026-12-21 | 5 | Not yet counted | Not yet counted | First week of the log. |

## Layers

Name the first layer that should have caught the problem:

- **acceptance**: an acceptance scenario, written before the build by someone other than the builder, with its stress set (twice, back and forth, Back, reload, double-click, slow network).
- **sequence**: a random sequence test (`apps/api/tests/test_repeats.py`, `apps/web/e2e/sequences.spec.ts`).
- **unit** or **browser**: an ordinary test of one behaviour.
- **breaker**: the breaker reviewer driving the live app or watching the recorded journeys.
- **visual**: the visual reviewer's walkthrough and design score.
- **spec**: a rule missing from or wrong in the design spec or review checklist.
- **walkthrough**: the weekly whole-app walkthrough.
- **process**: the way agents work, plan, score or report.

## Log

Guard paths are files in this repository, in backticks, separated by commas; `node scripts/check-escapes.mjs` checks they exist.

| ID | Date | What the founder found | Layer that should have caught it | Why it slipped | Guard left behind | Fix |
| --- | --- | --- | --- | --- | --- | --- |
| E-1 | 2026-12-22 | Switching help back and forth stacked help notices in the conversation, a new line for every click (six in his screenshot). | sequence | The API test changed help three times and treated a new line per change as correct; no test, CI state or review changed it twice. | `apps/api/tests/test_repeats.py`, `apps/api/tests/test_coach.py`, `apps/web/e2e/learn.spec.ts`, `apps/web/e2e/sequences.spec.ts`, `scripts/ui-journeys.mjs` | PR 24 |
| E-2 | 2026-12-22 | Pages cut from one to the next with no transition. | spec | The spec only limited motion, and every review judged still screenshots, where a hard cut cannot be seen. | `scripts/ui-journeys.mjs`, `.claude/agents/breaker.md`, `docs/design/review-checklist.md` | PR 25 (page fade, motion rules in the design spec, a browser test that the fade runs and stops under reduced motion) |
| E-3 | 2026-12-22 | The layout ignored the chat-app pattern learners know from ChatGPT, Claude and Gemini: no sidebar of sessions, input flush at the foot or mid-page. | spec | The checklist's heuristic 4 had dropped "follow platform and industry conventions", and nobody reviewed the app's shell as a whole. | `docs/design/conventions.md`, `docs/design/review-checklist.md`, `docs/quality/weekly-walkthrough.md` | PR 25 (app shell) |
| E-4 | 2026-12-22 | He could not tell whether unit or acceptance tests existed at all. | process | Tests existed but no document listed them or said what they cover. | `docs/architecture/testing.md` | PR 24 |
| E-5 | 2026-12-22 | The agent setup scored 80 of 100 on the day he found E-1 to E-3. | process | Every scorecard row asked whether a practice exists, never whether it caught anything. | `docs/quality/weekly-walkthrough.md`, `scripts/check-escapes.mjs` | Open until the weekly re-score on 2026-12-27 puts the escape rate at the top of the scorecard (walkthrough step 7). |
| E-6 | 2026-12-22 | The screens were clean but not best-in-class on spacing, text, number of buttons and number of clicks: on /learn a wall of status lines, three actions, a three-option help panel and the input all at once, and the answer button below the fold. | spec | Reviews scored how screens look, not how much they ask of the learner; nothing counted primary buttons, actions, words or whether the answer button was in view, and no rule capped the coach's lines. | `apps/web/e2e/ux-budget.spec.ts`, `apps/api/tests/test_repeats.py`, `.reviews/ux-pass/acceptance.json` | UX pass PR (help menu in the input, help beside the problem, earlier turns folded, coach lines capped, first visit to a problem in one press) |
| E-7 | 2026-12-23 | Resizing the window did not refit the widgets: the map stayed taller than a short window, the chat input shrank to a few letters on phones, and the open problem's choices slid under the input. | browser | Browser tests loaded each page fresh at a few widths, never resized an open one, and never used a short window. | `apps/web/e2e/resize.spec.ts`, `docs/design/design-system.md` | Fit-any-window PR |
