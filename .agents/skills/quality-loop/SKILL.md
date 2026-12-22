---
name: quality-loop
description: Catch problems before the founder does. Use on any task that changes something a person can press, toggle, revisit or navigate, and whenever a problem is reported that the agents missed. Covers the escape log, acceptance scenarios written before the build by someone other than the builder, the stress set, sequence tests, the breaker reviewer that judges a live app or its video, the conventions benchmark, calibrating reviewers on misses, and the weekly whole-app walkthrough. Portable: copy this skill and its files into another repository.
---

# Quality loop

## At a glance

- **Measure outcomes, not process.** The number that matters is how many problems the founder finds before the agents do. Log each one in the [escape log](../../../docs/quality/escapes.md) with the layer that should have caught it, and make the fix leave a guard behind. A setup that adds checklists while the founder keeps finding problems is not getting better.
- **Agree done before code, and not with yourself.** A separate acceptance writer turns the goal into Given/When/Then scenarios before the build. The builder does not edit them.
- **Try it the way people do.** Every scenario a person can act on carries the stress set: twice, toggle back, Back, reload, double-click, slow network. Most interaction bugs live in the second click, not the first.
- **Test sequences, not only steps.** Random runs of actions against the real app, with rules that must always hold, find orders nobody thought to write down.
- **Review the running app, or call the review blocked.** Stills cannot show text piling up or a page that cuts with no transition. The breaker reviewer drives a live browser or watches recorded video and traces.
- **Follow conventions people already know** unless the spec gives a written reason not to (Jakob's law).
- **Calibrate reviewers on misses**, and walk the whole app every week, outside any one change.

## Why

- Anthropic's long-running app harness used a separate evaluator that clicked through the running app with Playwright, and builder and evaluator agreed testable criteria before code; out of the box Claude was "a poor QA agent" that tested superficially and talked itself into approving, and it was tuned by reading where it disagreed with a person ([Harness design for long-running apps](https://www.anthropic.com/engineering/harness-design-long-running-apps)).
- Spec-driven development puts the spec first, "about user journeys, experiences, and what success looks like" ([GitHub, Spec Kit](https://github.blog/ai-and-ml/generative-ai/spec-driven-development-with-ai-get-started-with-a-new-open-source-toolkit/)).
- Model-based testing runs random command sequences against the real system and shrinks a failure to the shortest sequence that breaks it ([fast-check, model-based testing](https://fast-check.dev/docs/advanced/model-based-testing/)). Playwright's test agents explore a live app, write a test plan and generate tests from it ([Playwright test agents](https://playwright.dev/docs/test-agents)).
- "Follow platform and industry conventions" is half of Nielsen's fourth heuristic ([NN/g, 10 usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/)); "users prefer your site to work the same way as all the other sites they already know" ([Laws of UX, Jakob's law](https://lawsofux.com/jakobs-law/)).
- Krug's checks, used by the breaker: an obvious first action, pages built for scanning, easy recovery from mistakes, and familiar patterns ("conventions are your friends") (Steve Krug, *Don't Make Me Think, Revisited*, 2014).

## The loop

1. **Before building: acceptance.** For a task that changes what a person can do, start the `acceptance-writer` role (a separate agent from the builder) with the goal and the founder's words. It writes `.reviews/<task>/acceptance.json` (scenarios with `given`, `when`, `then` and a `stress` entry for each of the six stress cases) and it is committed before the first product commit. The plan's `behaviours` are the builder's own checks; the scenarios are the bar the reviewer holds the build to.
2. **While building: guards first.** For a reported bug, write the failing test first. For each scenario, write a browser test that does the stress set. For a stateful screen, add or extend a sequence test with rules that must always hold (no line said twice in a row, a setting change replaces its own line, a reload changes nothing).
3. **Before handing off: break it.** Start the `breaker` reviewer. It reads the acceptance scenarios, the escape log and the conventions, then drives the live app or watches the recorded journeys, and records `live.source` and `live.evidence` in its review. Without either, the review is blocked. Add a step to the recorded journeys for every new control a person can press, toggle or revisit.
4. **When the founder finds something: log it.** Add a row to the escape log the same day: what he found, the first layer that should have caught it, why it slipped, and the guard the fix added. Add his verdict as a calibration example if a reviewer passed the screen. The fix is not done until the guard exists and the row names it.
5. **Every week: walk the whole app** with the [weekly walkthrough](../../../docs/quality/weekly-walkthrough.md), count the week's escapes, and lead the scorecard with the escape rate.

## What the checks can and can't do

The records checks catch honest mistakes: scenarios written after the code, by the lead, or without the stress set; a review passed from stills. Someone who rewrites history or edits a record by hand can get past them, so the reviewer still reads the folder. Folders planned before these rules are named in `LEGACY_FOLDERS` (`scripts/review-check.mjs`); a change to that list shows in the diff and needs a reason in the pull request.

## The stress set

For each thing a person can press, toggle or revisit, say what must hold when they:

| Case | Do | Must hold, typically |
| --- | --- | --- |
| twice | Do it again straight away | Nothing new is said or shown; the second press is a no-op or says it already happened |
| toggle-back | Switch it back and forth several times | Only the latest choice shows; nothing piles up |
| back | Leave the page and press Back, then Forward | The same state as before, scroll and focus sensible |
| reload | Reload the page | The same content; nothing added, nothing lost |
| double-click | Double-click the control | Counts once |
| slow-network | Do it with a 2-second delay on requests | The control shows it is busy; a second press waits or is ignored |

## In this repository

| Piece | File |
| --- | --- |
| Escape log and its check | [`docs/quality/escapes.md`](../../../docs/quality/escapes.md), [`scripts/check-escapes.mjs`](../../../scripts/check-escapes.mjs) |
| Acceptance writer and the record check | [`.claude/agents/acceptance-writer.md`](../../../.claude/agents/acceptance-writer.md), `checkAcceptance` in [`scripts/agent-workflow.mjs`](../../../scripts/agent-workflow.mjs), order check in [`scripts/check-pr-records.mjs`](../../../scripts/check-pr-records.mjs) |
| Sequence tests | [`apps/api/tests/test_repeats.py`](../../../apps/api/tests/test_repeats.py), [`apps/web/e2e/sequences.spec.ts`](../../../apps/web/e2e/sequences.spec.ts) |
| Breaker reviewer and recordings | [`.claude/agents/breaker.md`](../../../.claude/agents/breaker.md), [`scripts/ui-break.mjs`](../../../scripts/ui-break.mjs), [`scripts/ui-journeys.mjs`](../../../scripts/ui-journeys.mjs); live-or-blocked rule in [`scripts/review-check.mjs`](../../../scripts/review-check.mjs) |
| Conventions benchmark | [`docs/design/conventions.md`](../../../docs/design/conventions.md), heuristic 4 in [`docs/design/review-checklist.md`](../../../docs/design/review-checklist.md) |
| Calibration on misses | [`design/calibration/examples.json`](../../../design/calibration/examples.json), [`design/calibration/agreement.md`](../../../design/calibration/agreement.md) |
| Weekly walkthrough | [`docs/quality/weekly-walkthrough.md`](../../../docs/quality/weekly-walkthrough.md) |
| Test inventory | [`docs/architecture/testing.md`](../../../docs/architecture/testing.md) |

## Bringing it to another repository

1. Copy this skill, `docs/quality/escapes.md` (empty the log), `docs/quality/weekly-walkthrough.md`, `scripts/check-escapes.mjs` and its test, and the two agent files (`acceptance-writer`, `breaker`). Fix the relative links.
2. Run `node scripts/check-escapes.mjs` in CI.
3. Write the conventions file for that product's surfaces: the two or three products its users already know, per surface, and what they share.
4. Add a recorded-journeys script like `scripts/ui-break.mjs` for the main flows, and one sequence test for the most stateful screen. Start with the flows the founder uses most.
5. Lead the project's scorecard with the escape rate from week one.
